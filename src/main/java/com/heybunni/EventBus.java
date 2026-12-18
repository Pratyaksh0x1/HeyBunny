package com.heybunni;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.kafka.config.KafkaListenerEndpointRegistry;

@Component
public class EventBus {
    private final KafkaTemplate<String,String> kafka;
    private final ObjectMapper json;
    private final LocalStore store;
    private final String role;
    private final boolean enabled;
    private final ServiceClient client;
    private final ExecutorService localDispatcher=Executors.newSingleThreadExecutor();
    private final AtomicLong published=new AtomicLong(), consumed=new AtomicLong(), failures=new AtomicLong();

    public EventBus(KafkaTemplate<String,String> kafka,ObjectMapper json,LocalStore store,ServiceClient client,@Value("${heybunni.role}") String role,@Value("${heybunni.kafka-enabled}") boolean enabled) {
        this.kafka=kafka;this.json=json;this.store=store;this.role=role;this.enabled=enabled;this.client=client;
    }

    public void publish(String id,Map<String,Object> event) throws Exception {
        if(enabled) kafka.send("heybunni.orders",id,json.writeValueAsString(event)).whenComplete((result,error)->{if(error==null)published.incrementAndGet();else failures.incrementAndGet();});
        else localDispatcher.submit(()->{
            for(String service:List.of("analytics","shipping","notification","inventory")) {
                try { client.call(service,"event",Map.of("id",eventId(id),"owner",event.get("owner"),"kind","order-event","payload",event,"_idempotent",true),""); }
                catch(Exception ignored) { System.err.println("Local event delivery failed for "+service+" order "+id); }
            }
        });
    }

    @KafkaListener(topics="heybunni.orders", autoStartup="#{'${heybunni.kafka-enabled}' == 'true' && ('${heybunni.role}' == 'inventory' || '${heybunni.role}' == 'notification' || '${heybunni.role}' == 'analytics' || '${heybunni.role}' == 'shipping')}")
    public void consume(String message) throws Exception {
        if (!java.util.List.of("inventory","notification","analytics","shipping").contains(role)) return;
        @SuppressWarnings("unchecked") Map<String,Object> event=json.readValue(message,Map.class);
        String id=String.valueOf(event.get("orderId"));
        if(role.equals("shipping"))event.put("shippingStatus","PROCESSING");
        store.put(eventId(id),String.valueOf(event.get("owner")),"order-event",event);consumed.incrementAndGet();
    }
    public Map<String,Object> metrics(){return Map.of("enabled",enabled,"topic","heybunni.orders","published",published.get(),"consumed",consumed.get(),"errors",failures.get());}
    private static String eventId(String id){return java.util.UUID.nameUUIDFromBytes(("event:"+id).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();}
}
