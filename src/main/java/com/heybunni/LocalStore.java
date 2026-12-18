package com.heybunni;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.sql.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

@Component
public class LocalStore {
    private final ObjectMapper json;
    private final String localUrl;

    public LocalStore(ObjectMapper json, @Value("${heybunni.role}") String role) {
        this.json = json;
        localUrl = "jdbc:sqlite:data/" + role + ".db";
        if (Services.DOMAINS.contains(role)) {
            try {
                Files.createDirectories(Path.of("data"));
                try (Connection c=local(); Statement s=c.createStatement()) {
                    s.execute("CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL)");
                    s.execute("CREATE INDEX IF NOT EXISTS owner_kind ON records(owner,kind)");
                    if (role.equals("auth")) {
                        s.execute("CREATE UNIQUE INDEX IF NOT EXISTS user_email ON records(json_extract(payload, '$.email')) WHERE kind='user'");
                    }
                }
            } catch(Exception e) { throw new IllegalStateException("Cannot initialize service database",e); }
        }
    }

    public Map<String,Object> put(String id, String owner, String kind, Map<String,Object> payload) {
        try(Connection c=local();PreparedStatement p=c.prepareStatement("INSERT INTO records VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET owner=excluded.owner,kind=excluded.kind,payload=excluded.payload")) {
            p.setString(1,id);p.setString(2,owner);p.setString(3,kind);p.setString(4,json.writeValueAsString(payload));p.executeUpdate();
            Map<String,Object> value=new LinkedHashMap<>(payload);value.put("id",id);value.put("owner",owner);return value;
        } catch(Exception e) { throw new IllegalStateException("Failed to save service record",e); }
    }

    public Optional<Map<String,Object>> get(String id) {
        return find("SELECT * FROM records WHERE id=?", id);
    }

    public Optional<Map<String,Object>> userByEmail(String email) {
        return find("SELECT * FROM records WHERE kind='user' AND json_extract(payload, '$.email')=?", email);
    }

    private Optional<Map<String,Object>> find(String sql, String value) {
        try(Connection c=local();PreparedStatement p=c.prepareStatement(sql)) {
            p.setString(1,value);
            try(ResultSet rs=p.executeQuery()){return rs.next()?Optional.of(localRow(rs)):Optional.empty();}
        } catch(Exception e){throw new IllegalStateException("Could not read service database",e);}
    }

    public List<Map<String,Object>> list(String owner, String kind) {
        try {
            List<Map<String,Object>> records=new ArrayList<>();
            try(Connection c=local();PreparedStatement p=c.prepareStatement(owner==null?"SELECT * FROM records WHERE kind=? LIMIT 100":"SELECT * FROM records WHERE kind=? AND owner=? LIMIT 100")) {
                p.setString(1,kind);if(owner!=null)p.setString(2,owner);try(ResultSet rs=p.executeQuery()){while(rs.next())records.add(localRow(rs));}
            }
            return records;
        } catch(Exception e) { throw new IllegalStateException("Failed to query service records",e); }
    }

    public Map<String,Object> reserve(String id,String owner,List<Map<String,Object>> items) {
        try(Connection c=local()){
            c.setAutoCommit(false);
            try{
                try(PreparedStatement p=c.prepareStatement("SELECT * FROM records WHERE id=?")){
                    p.setString(1,id);try(ResultSet rs=p.executeQuery()){if(rs.next()){Map<String,Object> existing=localRow(rs);if(!owner.equals(existing.get("owner")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Reservation already exists");c.commit();return existing;}}
                }
                Map<String,Integer> quantities=new HashMap<>();
                for(Map<String,Object> item:items)quantities.merge(String.valueOf(item.get("id")),((Number)item.get("quantity")).intValue(),Integer::sum);
                for(Map.Entry<String,Integer> item:quantities.entrySet()){
                    int available;
                    try(PreparedStatement p=c.prepareStatement("SELECT payload FROM records WHERE id=? AND kind='stock'")){
                        p.setString(1,item.getKey());try(ResultSet rs=p.executeQuery()){if(!rs.next())throw new ResponseStatusException(HttpStatus.CONFLICT,"Product out of stock");Map<String,Object> stock=json.readValue(rs.getString(1),new TypeReference<>(){});available=((Number)stock.get("quantity")).intValue();}
                    }
                    if(item.getValue()>available)throw new ResponseStatusException(HttpStatus.CONFLICT,"Insufficient stock");
                    try(PreparedStatement p=c.prepareStatement("UPDATE records SET payload=? WHERE id=?")){p.setString(1,json.writeValueAsString(Map.of("quantity",available-item.getValue())));p.setString(2,item.getKey());p.executeUpdate();}
                }
                Map<String,Object> value=new LinkedHashMap<>(Map.of("status","RESERVED","items",items));
                try(PreparedStatement p=c.prepareStatement("INSERT INTO records VALUES(?,?,?,?)")){p.setString(1,id);p.setString(2,owner);p.setString(3,"reservation");p.setString(4,json.writeValueAsString(value));p.executeUpdate();}
                c.commit();value.put("id",id);value.put("owner",owner);return value;
            }catch(Exception e){c.rollback();throw e;}
        }catch(ResponseStatusException e){throw e;}
        catch(Exception e){throw new IllegalStateException("Inventory reservation failed",e);}
    }

    private Connection local() throws SQLException { Connection c=DriverManager.getConnection(localUrl);try(Statement s=c.createStatement()){s.execute("PRAGMA busy_timeout=5000");}return c; }
    private Map<String,Object> localRow(ResultSet rs) throws Exception { Map<String,Object> value=json.readValue(rs.getString("payload"),new TypeReference<>(){});value.put("id",rs.getString("id"));value.put("owner",rs.getString("owner"));return value; }

}
