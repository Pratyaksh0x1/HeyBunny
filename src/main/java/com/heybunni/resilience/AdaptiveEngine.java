package com.heybunni.resilience;

import com.heybunni.Services;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;

@Aspect
@Component
public class AdaptiveEngine {
    private final Map<String, AdaptiveCircuit> circuits = new ConcurrentHashMap<>();
    private final Map<String, ThreadPoolExecutor> pools = new ConcurrentHashMap<>();
    private final Map<String, Semaphore> semaphores = new ConcurrentHashMap<>();
    private final Map<String,Map<String,Object>> publicCache = java.util.Collections.synchronizedMap(new LinkedHashMap<>(32,.75f,true){
        @Override protected boolean removeEldestEntry(Map.Entry<String,Map<String,Object>> eldest){return size()>64;}
    });
    private final ExecutorService shared = new ThreadPoolExecutor(0,140,30,TimeUnit.SECONDS,new SynchronousQueue<>(),new ThreadPoolExecutor.AbortPolicy());
    @Value("${heybunni.resilience-mode}") private volatile String mode;
    private final CircuitBreakerRegistry staticRegistry=CircuitBreakerRegistry.of(CircuitBreakerConfig.custom().failureRateThreshold(50).slidingWindowSize(100).minimumNumberOfCalls(10).waitDurationInOpenState(java.time.Duration.ofSeconds(3)).build());
    private final CircuitBreakerRegistry defaultRegistry=CircuitBreakerRegistry.ofDefaults();

    public AdaptiveEngine() {
        Services.DOMAINS.forEach(service -> {
            int capacity = Services.CAPACITY.getOrDefault(service, 20);
            circuits.put(service, new AdaptiveCircuit(Services.BASELINE.getOrDefault(service, 20), 3000));
            if (Services.DEDICATED.contains(service)) pools.put(service, new ThreadPoolExecutor(capacity, capacity, 30, TimeUnit.SECONDS, new SynchronousQueue<>(), new ThreadPoolExecutor.AbortPolicy()));
            else semaphores.put(service, new Semaphore(capacity));
        });
        circuits.put("banking",new AdaptiveCircuit(45,3000));
        semaphores.put("banking",new Semaphore(120));
    }

    public String mode(){return mode;}

    public synchronized void changeMode(String next){
        if(!List.of("none","static","resilience4j","adaptive").contains(next))throw new IllegalArgumentException("Unknown resilience mode");
        Services.DOMAINS.forEach(service->circuits.put(service,new AdaptiveCircuit(Services.BASELINE.getOrDefault(service,20),3000)));
        circuits.put("banking",new AdaptiveCircuit(45,3000));
        staticRegistry.getAllCircuitBreakers().forEach(CircuitBreaker::reset);
        defaultRegistry.getAllCircuitBreakers().forEach(CircuitBreaker::reset);
        publicCache.clear();mode=next;
    }

    @Around("@annotation(com.heybunni.resilience.AdaptiveCall) && args(service,operation,body,*)")
    public Object intercept(ProceedingJoinPoint join, String service, String operation, Map<String,Object> body) throws Throwable {
        if ("none".equals(mode)) return join.proceed();
        if ("static".equals(mode)||"resilience4j".equals(mode)) return baselineCall(join,service);
        AdaptiveCircuit circuit = circuits.get(service);
        if (circuit == null) return join.proceed();
        String cacheKey=List.of("catalog","search","recommendation").contains(service)&&List.of("list","find").contains(operation)?service+":"+operation+":"+body.getOrDefault("q","")+":"+body.getOrDefault("productId",""):null;
        int maxRetries = "GET".equals(body.get("_method")) || Boolean.TRUE.equals(body.get("_idempotent")) ? 4 : 0;
        Throwable last = null;
        for (int attempt = 0; attempt <= maxRetries; attempt++) {
            if (circuit.state() == AdaptiveCircuit.State.OPEN) {circuit.reject();break;}
            if (attempt > 0 && circuit.state() != AdaptiveCircuit.State.CLOSED && circuit.state() != AdaptiveCircuit.State.DEGRADED) break;
            if (attempt == 1 && (circuit.state()!=AdaptiveCircuit.State.CLOSED||last instanceof TimeoutException)) continue;
            if (attempt > 1) Thread.sleep((long)Math.min(2000, 100 * Math.pow(2, attempt - 2) * ThreadLocalRandom.current().nextDouble(.8,1.2)));
            int capacity = Services.CAPACITY.getOrDefault(service,20);
            if (!circuit.acquire(capacity)) break;
            Semaphore semaphore = semaphores.get(service);
            if (semaphore != null && !semaphore.tryAcquire()) { circuit.release(); break; }
            long start = System.nanoTime();
            Future<Object> future = null;
            try {
                ExecutorService pool = pools.containsKey(service) ? pools.get(service) : shared;
                future = pool.submit(() -> {
                    try { return join.proceed(); }
                    catch (Throwable exception) { throw new CompletionException(exception); }
                    finally { if (semaphore != null) semaphore.release(); circuit.release(); }
                });
                Object result = future.get(circuit.timeoutMillis(), TimeUnit.MILLISECONDS);
                circuit.record((System.nanoTime()-start)/1e6,false);
                if(cacheKey!=null&&result instanceof Map<?,?> map&&!Boolean.FALSE.equals(map.get("available"))&&!Boolean.TRUE.equals(map.get("fallback"))){
                    @SuppressWarnings("unchecked") Map<String,Object> value=(Map<String,Object>)map;publicCache.put(cacheKey,new LinkedHashMap<>(value));
                }
                return result;
            } catch (RejectedExecutionException exception) {
                if (semaphore != null) semaphore.release(); circuit.release(); last = exception; break;
            } catch (TimeoutException exception) {
                if (future != null) future.cancel(true); last = exception;
                circuit.record((System.nanoTime()-start)/1e6,true);
            } catch (ExecutionException exception) {
                last = exception.getCause(); circuit.record((System.nanoTime()-start)/1e6,true);
            } catch (InterruptedException exception) {
                if (future != null) future.cancel(true); Thread.currentThread().interrupt(); throw exception;
            }
        }
        Map<String,Object> cached=cacheKey==null?null:publicCache.get(cacheKey);
        if(cached!=null){Map<String,Object> fallback=new LinkedHashMap<>(cached);fallback.put("available",true);fallback.put("fallback",true);fallback.put("service",service);fallback.put("state",circuit.state().name());return fallback;}
        return Map.of("available", false, "fallback", true, "service", service, "state", circuit.state().name(), "message", last == null ? "Service capacity unavailable" : "Temporary service disruption");
    }

    public Map<String,Object> metrics() {
        Map<String,Object> values = new LinkedHashMap<>();
        Services.DOMAINS.forEach(name -> {
            if("static".equals(mode)||"resilience4j".equals(mode)){
                CircuitBreaker cb=registry().circuitBreaker(name);CircuitBreaker.Metrics m=cb.getMetrics();
                values.put(name,Map.of("state",cb.getState().name(),"requests",m.getNumberOfBufferedCalls(),"rejected",m.getNumberOfNotPermittedCalls(),"errorRate",m.getFailureRate(),"timeoutMs",5000,"admissionPercent",cb.getState()==CircuitBreaker.State.OPEN?0:100));
            }else values.put(name,circuits.get(name).metrics());
        });return values;
    }
    private CircuitBreakerRegistry registry(){return "static".equals(mode)?staticRegistry:defaultRegistry;}
    private Object baselineCall(ProceedingJoinPoint join,String service)throws Throwable{
        CircuitBreaker cb=registry().circuitBreaker(service);
        if(!cb.tryAcquirePermission())return Map.of("available",false,"fallback",true,"state",cb.getState().name(),"service",service);
        long start=System.nanoTime();Future<Object> task=null;
        try{
            task=shared.submit(()->{try{return join.proceed();}catch(Throwable e){throw new CompletionException(e);}});
            Object value=task.get(5000,TimeUnit.MILLISECONDS);cb.onSuccess(System.nanoTime()-start,TimeUnit.NANOSECONDS);return value;
        }catch(Exception e){if(task!=null)task.cancel(true);cb.onError(System.nanoTime()-start,TimeUnit.NANOSECONDS,e);return Map.of("available",false,"fallback",true,"state",cb.getState().name(),"service",service);}
    }
}
