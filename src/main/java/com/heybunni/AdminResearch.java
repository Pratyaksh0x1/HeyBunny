package com.heybunni;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heybunni.resilience.AdaptiveEngine;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.apache.kafka.clients.admin.Admin;

@RestController
@RequestMapping("/api/admin")
public class AdminResearch {
    private final ServiceClient client;
    private final AdaptiveEngine adaptive;
    private final ObjectMapper json;
    private final String role, chaosToken;
    private final boolean chaosEnabled;
    private final Admin kafkaAdmin;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final ExecutorService monitoring=Executors.newFixedThreadPool(4);
    private final AtomicBoolean running=new AtomicBoolean();
    private volatile boolean cancelled;
    private volatile String progress="Idle";
    private volatile Map<String,Object> current=Map.of();
    private final Path historyPath=Path.of("data/research-comparisons.json");
    private final List<Map<String,Object>> history=new CopyOnWriteArrayList<>();

    public AdminResearch(ServiceClient client,AdaptiveEngine adaptive,ObjectMapper json,@Value("${heybunni.role}") String role,@Value("${heybunni.chaos-token}") String chaosToken,@Value("${heybunni.chaos-enabled}") boolean chaosEnabled,@Value("${spring.kafka.bootstrap-servers}") String brokers){
        this.client=client;this.adaptive=adaptive;this.json=json;this.role=role;this.chaosToken=chaosToken;this.chaosEnabled=chaosEnabled;
        kafkaAdmin=role.equals("bff")?Admin.create(Map.of("bootstrap.servers",brokers,"request.timeout.ms",1500,"default.api.timeout.ms",2000)):null;
        if(role.equals("bff")&&Files.exists(historyPath))try{history.addAll(json.readValue(historyPath.toFile(),new TypeReference<List<Map<String,Object>>>(){}));}catch(Exception e){System.err.println("Could not read research history");}
    }

    private void admin(String token)throws Exception{
        if(!role.equals("bff"))throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if(token==null||token.isBlank())throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Admin login required");
        Object user=client.control("auth","admin-session",Map.of(),token,null).get("user");
        if(!(user instanceof Map<?,?> map)||!"admin".equals(map.get("role")))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Admin only");
    }

    @GetMapping("/status") public Map<String,Object> status(@RequestHeader(value="X-User-JWT",defaultValue="") String token)throws Exception{
        admin(token);
        List<CompletableFuture<Map<String,Object>>> futures=Services.DOMAINS.stream().map(service->CompletableFuture.supplyAsync(()->{
            long start=System.nanoTime();
            try{Map<String,Object> data=new LinkedHashMap<>(client.control(service,"status",null,"",null));data.put("health","UP");data.put("controlLatencyMs",(System.nanoTime()-start)/1e6);return data;}
            catch(Exception e){return Map.<String,Object>of("service",service,"health","UNREACHABLE","fault","unknown");}
        },monitoring)).toList();
        List<Map<String,Object>> services=futures.stream().map(CompletableFuture::join).toList();
        return Map.of("services",services,"bffCircuits",adaptive.metrics(),"mode",adaptive.mode(),"chaosEnabled",chaosEnabled,"benchmarkRunning",running.get(),"progress",progress,"updatedAt",Instant.now().toString(),"kafka",kafkaStatus());
    }
    private Map<String,Object> kafkaStatus(){try{var nodes=kafkaAdmin.describeCluster().nodes().get(1500,TimeUnit.MILLISECONDS);var topics=kafkaAdmin.listTopics().names().get(1500,TimeUnit.MILLISECONDS);return Map.of("reachable",!nodes.isEmpty(),"brokers",nodes.size(),"topics",topics);}catch(Exception e){return Map.of("reachable",false,"brokers",0,"topics",List.of());}}

    @PostMapping("/fault") public Map<String,Object> fault(@RequestHeader(value="X-User-JWT",defaultValue="") String token,@RequestBody Map<String,Object> body)throws Exception{
        admin(token);if(running.get())throw new ResponseStatusException(HttpStatus.CONFLICT,"Benchmark is controlling faults");
        String service=String.valueOf(body.get("service")), fault=String.valueOf(body.get("fault"));validate(service,fault);return setFault(service,fault);
    }

    @GetMapping("/comparisons") public Map<String,Object> comparisons(@RequestHeader(value="X-User-JWT",defaultValue="") String token)throws Exception{
        admin(token);return Map.of("running",running.get(),"progress",progress,"current",current,"history",history);
    }

    @PostMapping("/compare") public Map<String,Object> compare(@RequestHeader(value="X-User-JWT",defaultValue="") String token,@RequestBody Map<String,Object> body)throws Exception{
        admin(token);if(!chaosEnabled)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Start with chaos enabled");
        String target=String.valueOf(body.getOrDefault("target","catalog")),fault=String.valueOf(body.getOrDefault("fault","hard"));validate(target,fault);
        int count=number(body.getOrDefault("requests",40),10,500),concurrency=number(body.getOrDefault("concurrency",4),1,24);
        if(!running.compareAndSet(false,true))throw new ResponseStatusException(HttpStatus.CONFLICT,"A comparison is already running");
        cancelled=false;progress="Preparing comparison";String id=UUID.randomUUID().toString();current=Map.of();
        worker.submit(()->run(id,target,fault,count,concurrency));return Map.of("id",id,"running",true);
    }

    @PostMapping("/cancel") public Map<String,Object> cancel(@RequestHeader(value="X-User-JWT",defaultValue="") String token)throws Exception{admin(token);cancelled=true;return Map.of("running",running.get());}

    private void run(String id,String target,String fault,int count,int concurrency){
        String originalMode=adaptive.mode();List<Map<String,Object>> rows=new ArrayList<>();List<String> faultTargets=fault.equals("simultaneous")?List.of(target,target.equals("catalog")?"search":"catalog"):List.of(target);
        Map<String,String> priorFaults=new LinkedHashMap<>();String workload=target.equals("catalog")?"catalog":target.equals("search")?"search":target.equals("recommendation")?"recommendation":List.of("cart","inventory","payment","auth","notification").contains(target)?"order":target;
        String operation=List.of("catalog","recommendation").contains(workload)?"list":workload.equals("search")?"find":"probe";
        try{
            for(String service:Services.DOMAINS){Map<String,Object> state=client.control(service,"status",null,"",null);priorFaults.put(service,String.valueOf(state.get("fault")));if(!"none".equals(state.get("fault")))setFault(service,"none");}
            for(String mode:List.of("none","static","resilience4j","adaptive")){
                if(cancelled)break;progress="Warming "+mode;changeClusterMode(mode);
                for(int i=0;i<10&&!cancelled;i++)sample(workload,operation);
                if(cancelled)break;progress="Testing "+mode+" / "+fault;
                for(String service:faultTargets)setFault(service,fault.equals("simultaneous")?"hard":fault);
                List<Sample> samples=new ArrayList<>();long started=System.nanoTime();
                try(ExecutorService load=Executors.newFixedThreadPool(concurrency)){
                    List<Future<Sample>> calls=new ArrayList<>();for(int i=0;i<count;i++)calls.add(load.submit(()->cancelled?null:sample(workload,operation)));
                    for(Future<Sample> call:calls){Sample s=call.get();if(s!=null)samples.add(s);}
                }finally{for(String service:faultTargets)setFault(service,"none");}
                double elapsed=(System.nanoTime()-started)/1e9;progress="Measuring recovery / "+mode;
                long recoveryStart=System.nanoTime();Double recovery=null;
                while(!cancelled&&(System.nanoTime()-recoveryStart)<15_000_000_000L){
                    Sample probe=sample(workload,operation);if(probe.fresh){recovery=(System.nanoTime()-recoveryStart)/1e6;break;}Thread.sleep(150);
                }
                Map<String,Object> row=summary(mode,samples,elapsed,recovery);rows.add(row);current=runData(id,target,fault,workload,count,concurrency,rows,"RUNNING");
            }
            progress=cancelled?"Cancelled":"Comparison complete";
            current=runData(id,target,fault,workload,count,concurrency,rows,cancelled?"CANCELLED":"COMPLETED");history.add(0,current);while(history.size()>25)history.remove(history.size()-1);saveHistory();
        }catch(Exception e){progress="Comparison failed: "+e.getClass().getSimpleName();current=runData(id,target,fault,workload,count,concurrency,rows,"FAILED");history.add(0,current);saveHistory();}
        finally{
            for(String service:faultTargets)try{setFault(service,"none");}catch(Exception ignored){}
            for(var entry:priorFaults.entrySet())try{setFault(entry.getKey(),entry.getValue());}catch(Exception ignored){}
            try{changeClusterMode(originalMode);}catch(Exception ignored){}running.set(false);
        }
    }
    private record Sample(double ms,boolean available,boolean fresh,boolean fallback){}
    private Sample sample(String service,String operation){long start=System.nanoTime();boolean available=false,fallback=false;try{Map<String,Object> value=client.call(service,operation,Map.of("_method","GET","q","airpods"),"");available=!Boolean.FALSE.equals(value.get("available"));fallback=Boolean.TRUE.equals(value.get("fallback"));}catch(Exception ignored){}return new Sample((System.nanoTime()-start)/1e6,available,available&&!fallback,fallback);}
    private Map<String,Object> summary(String mode,List<Sample> results,double elapsed,Double recovery){
        int n=results.size();double[] times=results.stream().mapToDouble(Sample::ms).sorted().toArray();long available=results.stream().filter(Sample::available).count(),fresh=results.stream().filter(Sample::fresh).count(),fallback=results.stream().filter(Sample::fallback).count();
        Map<String,Object> row=new LinkedHashMap<>();row.put("mode",mode);row.put("requests",n);row.put("available",available);row.put("fresh",fresh);row.put("fallback",fallback);row.put("failed",n-available);row.put("availabilityPercent",n==0?0:100.0*available/n);row.put("p99Millis",n==0?0:times[(int)Math.ceil(n*.99)-1]);row.put("meanMillis",Arrays.stream(times).average().orElse(0));row.put("throughput",n/Math.max(elapsed,.001));row.put("recoveryMillis",recovery);row.put("bffMetrics",adaptive.metrics());return row;
    }
    private Map<String,Object> runData(String id,String target,String fault,String workload,int count,int concurrency,List<Map<String,Object>> rows,String status){return Map.of("id",id,"target",target,"fault",fault,"workload",workload,"requestsPerMode",count,"concurrency",concurrency,"status",status,"recordedAt",Instant.now().toString(),"results",List.copyOf(rows));}
    private void saveHistory(){try{Files.createDirectories(historyPath.getParent());json.writerWithDefaultPrettyPrinter().writeValue(historyPath.toFile(),history);}catch(Exception e){System.err.println("Could not save experiment history");}}
    private void changeClusterMode(String mode)throws Exception{for(String s:Services.DOMAINS)client.control(s,"mode",Map.of("mode",mode),"",chaosToken);adaptive.changeMode(mode);}
    private Map<String,Object> setFault(String service,String fault)throws Exception{return client.control(service,"chaos",Map.of("fault",fault),"",chaosToken);}
    private void validate(String service,String fault){if(!Services.DOMAINS.contains(service)||!List.of("none","hard","gradual","cascade","partition","spike","transient","simultaneous").contains(fault))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid fault or service");}
    private int number(Object value,int min,int max){if(!(value instanceof Number n)||n.intValue()<min||n.intValue()>max)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid load parameter");return n.intValue();}
}
