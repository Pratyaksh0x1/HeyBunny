package com.heybunni;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

@Component
public class LocalAuth {
    private final LocalStore store;
    private final SecureRandom random=new SecureRandom();
    public LocalAuth(LocalStore store){this.store=store;}

    public synchronized Map<String,Object> register(Map<String,Object> request) throws Exception {
        String email=email(request), password=String.valueOf(request.getOrDefault("password","")),name=String.valueOf(request.getOrDefault("name","" )).trim();
        if(password.length()<8||password.length()>128||name.isBlank()||name.length()>100)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Enter a name and a password of 8–128 characters");
        String userId=UUID.randomUUID().toString().replace("-", "");
        if(store.userByEmail(email).isPresent())throw new ResponseStatusException(HttpStatus.CONFLICT,"An account already exists");
        byte[] salt=new byte[16];random.nextBytes(salt);
        store.put(userId,userId,"user",Map.of("email",email,"name",name,"salt",Base64.getEncoder().encodeToString(salt),"password",Base64.getEncoder().encodeToString(hash(password,salt))));
        return login(request);
    }
    public Map<String,Object> login(Map<String,Object> request) throws Exception {
        String email=email(request),password=String.valueOf(request.getOrDefault("password",""));
        Map<String,Object> user=store.userByEmail(email).orElseThrow(LocalAuth::unauthorized);
        if(!MessageDigest.isEqual(hash(password,Base64.getDecoder().decode((String)user.get("salt"))),Base64.getDecoder().decode((String)user.get("password"))))throw unauthorized();
        byte[] bytes=new byte[32];random.nextBytes(bytes);String token=Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        store.put(identifier(token),String.valueOf(user.get("id")),"session",Map.of("expiresAt",Instant.now().plusSeconds(86400).getEpochSecond()));
        return Map.of("token",token,"user",publicUser(user));
    }
    public Map<String,Object> verify(String token) throws Exception {
        if(token==null||token.isBlank())throw unauthorized();
        Map<String,Object> session=store.get(identifier(token)).orElseThrow(LocalAuth::unauthorized);
        if(!(session.get("expiresAt") instanceof Number expiry)||expiry.longValue()<Instant.now().getEpochSecond())throw unauthorized();
        Map<String,Object> user=store.get(String.valueOf(session.get("owner"))).orElseThrow(LocalAuth::unauthorized);
        return Map.of("user",publicUser(user));
    }
    public Map<String,Object> logout(String token) throws Exception {
        verify(token);String id=identifier(token);Map<String,Object> session=store.get(id).orElseThrow(LocalAuth::unauthorized);store.put(id,String.valueOf(session.get("owner")),"session",Map.of("expiresAt",0));return Map.of("ok",true);
    }
    private String email(Map<String,Object> r){String email=String.valueOf(r.getOrDefault("email","")).trim().toLowerCase(Locale.ROOT);if(!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")||email.length()>254)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid email");return email;}
    private static byte[] hash(String password,byte[] salt)throws Exception{PBEKeySpec spec=new PBEKeySpec(password.toCharArray(),salt,210_000,256);try{return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();}finally{spec.clearPassword();}}
    private static String identifier(String value)throws Exception{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))).substring(0,32);}
    private static Map<String,Object> publicUser(Map<String,Object> user){return Map.of("$id",user.get("id"),"email",user.get("email"),"name",user.get("name"),"role",user.getOrDefault("role","customer"));}
    private static ResponseStatusException unauthorized(){return new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid credentials or session");}
}
