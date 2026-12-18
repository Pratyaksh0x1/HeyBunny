package com.heybunni;

import com.heybunni.resilience.AdaptiveEngine;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
public class DomainController {
    private final String role, internalToken, chaosToken;
    private final boolean chaosEnabled;
    private final LocalStore store;
    private final ServiceClient client;
    private final EventBus events;
    private final AdaptiveEngine adaptive;
    private final LocalAuth auth;
    private volatile String fault="none";
    private volatile long faultStarted=0;
    private final Set<String> activeOrders=ConcurrentHashMap.newKeySet();

    public DomainController(@Value("${heybunni.role}") String role,@Value("${heybunni.internal-token}") String internalToken,@Value("${heybunni.chaos-token}") String chaosToken,@Value("${heybunni.chaos-enabled}") boolean chaosEnabled,LocalStore store,ServiceClient client,EventBus events,AdaptiveEngine adaptive,LocalAuth auth) {
        this.role=role;this.internalToken=internalToken;this.chaosToken=chaosToken;this.chaosEnabled=chaosEnabled;this.store=store;this.client=client;this.events=events;this.adaptive=adaptive;this.auth=auth;
    }

    @GetMapping("/internal/status") public Map<String,Object> status(@RequestHeader("X-HeyBunni-Internal") String token) {
        authorize(token); return Map.of("service",role,"fault",fault,"circuits",adaptive.metrics(),"mode",adaptive.mode(),"events",events.metrics());
    }

    @PostMapping("/internal/admin-session") public Map<String,Object> adminSession(@RequestHeader("X-HeyBunni-Internal") String token,@RequestHeader("X-User-JWT") String jwt) throws Exception {
        authorize(token);if(!role.equals("auth"))throw new ResponseStatusException(HttpStatus.NOT_FOUND);return auth.verify(jwt);
    }
    @PostMapping("/internal/mode") public Map<String,Object> changeMode(@RequestHeader("X-HeyBunni-Internal") String token,@RequestHeader("X-Chaos-Token") String supplied,@RequestBody Map<String,Object> body) {
        authorize(token);if(!chaosEnabled||!chaosToken.equals(supplied))throw new ResponseStatusException(HttpStatus.FORBIDDEN);adaptive.changeMode(String.valueOf(body.get("mode")));return Map.of("mode",adaptive.mode());
    }
    @PostMapping("/internal/probe") public Map<String,Object> probe(@RequestHeader("X-HeyBunni-Internal") String token) throws Exception {
        authorize(token);injectFault();
        List<String> dependencies=switch(role){case "order"->List.of("cart","inventory","payment","auth","notification");case "search","recommendation"->List.of("catalog");case "payment"->List.of("banking");default->List.of();};
        for(String dependency:dependencies)client.required(dependency,"probe",read(),"");
        return Map.of("available",true,"service",role);
    }

    @PostMapping("/internal/chaos") public Map<String,Object> chaos(@RequestHeader("X-HeyBunni-Internal") String token,@RequestHeader("X-Chaos-Token") String supplied,@RequestBody Map<String,Object> body) {
        authorize(token);
        if(!chaosEnabled||!chaosToken.equals(supplied)) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Chaos controls disabled");
        String requested=String.valueOf(body.get("fault"));
        if(!List.of("none","hard","gradual","cascade","partition","spike","transient").contains(requested)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unknown fault");
        fault=requested;faultStarted=System.currentTimeMillis();return Map.of("service",role,"fault",fault);
    }

    @PostMapping("/internal/{operation}") public Map<String,Object> operate(@PathVariable String operation,@RequestHeader("X-HeyBunni-Internal") String token,@RequestHeader(value="X-User-JWT",defaultValue="") String jwt,@RequestBody Map<String,Object> body) throws Exception {
        authorize(token); injectFault();
        return switch(role) {
            case "catalog" -> catalog(operation,body);
            case "auth" -> switch(operation){case "register"->auth.register(body);case "login"->auth.login(body);case "logout"->auth.logout(jwt);default->auth.verify(jwt);};
            case "search" -> search(body,jwt);
            case "recommendation" -> recommendations(body,jwt);
            case "cart" -> cart(operation,body);
            case "inventory" -> operation.equals("event")?records(operation,body):inventory(operation,body);
            case "payment" -> payment(body);
            case "order" -> order(operation,body,jwt);
            case "review" -> review(operation,body);
            case "shipping","notification","analytics" -> records(operation,body);
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Unknown service");
        };
    }

    @GetMapping("/api/config") public Map<String,Object> config() { requireBff();return Map.of("auth","local","database","per-service"); }
    @PostMapping("/api/auth/{operation}") public Map<String,Object> authenticate(@PathVariable String operation,@RequestBody Map<String,Object> body,@RequestHeader(value="X-User-JWT",defaultValue="") String jwt) throws Exception { requireBff();if(!List.of("register","login","logout","verify").contains(operation))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid auth operation");return client.required("auth",operation,body,jwt); }
    @GetMapping("/api/products") public Map<String,Object> products(@RequestParam(defaultValue="") String q) throws Exception {
        requireBff();return client.call(q.isBlank()?"catalog":"search",q.isBlank()?"list":"find",Map.of("q",q,"_method","GET"),"");
    }
    @GetMapping("/api/products/{productId}") public Map<String,Object> product(@PathVariable String productId) throws Exception {
        requireBff();return client.required("catalog","get",Map.of("id",id(productId),"_method","GET"),"");
    }
    @GetMapping("/api/recommendations") public Map<String,Object> recommendations(@RequestParam(defaultValue="") String productId) throws Exception {
        requireBff();return client.call("recommendation","list",productId.isBlank()?read():Map.of("productId",id(productId),"_method","GET"),"");
    }
    @GetMapping("/api/reviews") public Map<String,Object> reviews(@RequestParam String productId) throws Exception { requireBff();return client.call("review","list",Map.of("productId",id(productId),"_method","GET"),""); }
    @PostMapping("/api/reviews") public Map<String,Object> addReview(@RequestBody Map<String,Object> body,@RequestHeader("X-User-JWT") String jwt) throws Exception {
        requireBff();return client.required("review","write",Map.of("productId",id(body.get("productId")),"owner",owner(jwt),"rating",number(body.get("rating")),"text",String.valueOf(body.getOrDefault("text",""))),jwt);
    }
    @GetMapping("/api/notifications") public Map<String,Object> notifications(@RequestHeader("X-User-JWT") String jwt) throws Exception {requireBff();return client.call("notification","list",Map.of("owner",owner(jwt),"_method","GET"),jwt);}
    @GetMapping("/api/shipping") public Map<String,Object> shipping(@RequestHeader("X-User-JWT") String jwt) throws Exception {requireBff();return client.call("shipping","list",Map.of("owner",owner(jwt),"_method","GET"),jwt);}
    @GetMapping("/api/cart") public Map<String,Object> getCart(@RequestHeader("X-User-JWT") String jwt) throws Exception { requireBff();return client.required("cart","get",Map.of("owner",owner(jwt),"_method","GET"),jwt); }
    @PutMapping("/api/cart") public Map<String,Object> saveCart(@RequestHeader("X-User-JWT") String jwt,@RequestBody Map<String,Object> body) throws Exception {
        requireBff();return client.required("cart","save",Map.of("owner",owner(jwt),"items",body.getOrDefault("items",List.of()),"_idempotent",true),jwt);
    }
    @PostMapping("/api/orders") public Map<String,Object> checkout(@RequestHeader("X-User-JWT") String jwt,@RequestBody Map<String,Object> body) throws Exception {
        requireBff();return client.required("order","checkout",Map.of("owner",owner(jwt),"orderId",orderId(body.get("orderId"))),jwt);
    }
    @GetMapping("/api/orders") public Map<String,Object> orders(@RequestHeader("X-User-JWT") String jwt) throws Exception { requireBff();return client.required("order","list",Map.of("owner",owner(jwt),"_method","GET"),jwt); }
    @GetMapping("/api/metrics") public Map<String,Object> metrics(@RequestHeader(value="X-User-JWT",defaultValue="") String jwt) throws Exception { requireBff();Map<String,Object> account=map(client.control("auth","admin-session",Map.of(),jwt,null).get("user"));if(!"admin".equals(account.get("role")))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Admin access required");return Map.of("scope","BFF outbound calls","services",adaptive.metrics()); }

    private Map<String,Object> catalog(String operation,Map<String,Object> body) {
        if(operation.equals("get")) return Map.of("product",store.get(id(body.get("id"))).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Product missing")));
        return Map.of("products",store.list(null,"product"));
    }
    private Map<String,Object> search(Map<String,Object> body,String jwt) throws Exception {
        String q=String.valueOf(body.getOrDefault("q","")).toLowerCase(Locale.ROOT);
        Map<String,Object> catalog=client.required("catalog","list",read(),jwt);
        return Map.of("products",items(catalog.get("products")).stream().filter(p->p.toString().toLowerCase(Locale.ROOT).contains(q)).toList(),"fallback",Boolean.TRUE.equals(catalog.get("fallback")));
    }
    private Map<String,Object> recommendations(Map<String,Object> body,String jwt)throws Exception{
        Map<String,Object> catalog=client.required("catalog","list",read(),jwt);
        List<Map<String,Object>> products=items(catalog.get("products"));
        String productId=String.valueOf(body.getOrDefault("productId",""));
        Map<String,Object> selected=products.stream().filter(p->productId.equals(p.get("id"))).findFirst().orElse(Map.of());
        String category=String.valueOf(selected.getOrDefault("category",""));
        Comparator<Map<String,Object>> ranking=Comparator.comparingInt((Map<String,Object> p)->relatedness(category,String.valueOf(p.get("category")))).reversed()
            .thenComparing(Comparator.comparingDouble((Map<String,Object> p)->((Number)p.getOrDefault("rating",0)).doubleValue()).reversed());
        List<Map<String,Object>> result=products.stream().filter(p->!productId.equals(p.get("id"))).sorted(ranking).limit(4).toList();
        return Map.of("products",result,"fallback",Boolean.TRUE.equals(catalog.get("fallback")));
    }
    private static int relatedness(String selected,String candidate){
        if(selected.isBlank())return 0;
        if(selected.equals(candidate))return 2;
        List<List<String>> groups=List.of(List.of("mobile-accessories","smartphones","laptops","tablets"),List.of("mens-watches","womens-bags","mens-shirts","sunglasses"),List.of("beauty","fragrances"),List.of("home-decoration","furniture"));
        return groups.stream().anyMatch(group->group.contains(selected)&&group.contains(candidate))?1:0;
    }
    private Map<String,Object> cart(String operation,Map<String,Object> body) {
        String owner=id(body.get("owner"));
        if(operation.equals("save")) return store.put(owner,owner,"cart",Map.of("items",items(body.get("items"))));
        return store.get(owner).orElse(Map.of("items",List.of()));
    }
    private synchronized Map<String,Object> inventory(String operation,Map<String,Object> body) {
        String reservation=orderId(body.get("orderId"));
        List<Map<String,Object>> lines=items(body.get("items"));
        for(Map<String,Object> line:lines) {
            if(number(line.get("quantity"))<1||number(line.get("quantity"))>10) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Quantity unavailable");
        }
        return store.reserve(reservation,id(body.get("owner")),lines);
    }
    private synchronized Map<String,Object> payment(Map<String,Object> body) throws Exception {
        String order=orderId(body.get("orderId"));
        Optional<Map<String,Object>> previous=store.get(order);
        if(previous.isPresent()){
            if(!id(body.get("owner")).equals(previous.get().get("owner"))||number(body.get("amount"))!=number(previous.get().get("amount")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Payment already exists with different details");
            return previous.get();
        }
        Map<String,Object> bank=client.required("banking","authorize",Map.of("orderId",order,"amount",body.get("amount"),"_idempotent",true),"");
        if(!"AUTHORIZED".equals(bank.get("status")))throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Bank authorization failed");
        return store.put(order,id(body.get("owner")),"payment",Map.of("status","AUTHORIZED","mode","SIMULATED","amount",body.get("amount")));
    }
    private Map<String,Object> order(String operation,Map<String,Object> body,String jwt) throws Exception {
        String owner=id(body.get("owner"));
        if(operation.equals("list"))return Map.of("orders",store.list(owner,"order"));
        String orderId=orderId(body.get("orderId"));
        Optional<Map<String,Object>> previous=store.get(orderId);
        if(previous.isPresent()) {
            if(!owner.equals(previous.get().get("owner"))) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Order does not belong to user");
            return previous.get();
        }
        if(!activeOrders.add(orderId))throw new ResponseStatusException(HttpStatus.CONFLICT,"Order is processing");
        try {
            if(!owner.equals(owner(jwt)))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"User mismatch");
            List<Map<String,Object>> lines=items(client.required("cart","get",Map.of("owner",owner,"_method","GET"),jwt).get("items"));
            if(lines.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Cart is empty");
            long total=0;List<Map<String,Object>> priced=new ArrayList<>();
            for(Map<String,Object> line:lines){
                String productId=id(line.get("id")); int quantity=number(line.get("quantity"));
                if(quantity<1||quantity>10)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid quantity");
                Map<String,Object> product=map(client.required("catalog","get",Map.of("id",productId,"_method","GET"),jwt).get("product"));
                long price=number(product.get("price"));total+=price*quantity;
                priced.add(Map.of("id",productId,"quantity",quantity,"title",product.get("title"),"price",price));
            }
            client.required("inventory","reserve",Map.of("orderId",orderId,"owner",owner,"items",priced,"_idempotent",true),jwt);
            client.required("payment","authorize",Map.of("orderId",orderId,"owner",owner,"amount",total,"_idempotent",true),jwt);
            Map<String,Object> result=store.put(orderId,owner,"order",Map.of("status","CONFIRMED","items",priced,"total",total,"paymentMode","SIMULATED","createdAt",java.time.Instant.now().toString()));
            events.publish(orderId,Map.of("orderId",orderId,"owner",owner,"items",priced,"total",total,"type","ORDER_CONFIRMED"));
            client.call("notification","record",Map.of("id",orderId,"owner",owner,"kind","notification","payload",Map.of("message","Order confirmed"),"_idempotent",true),jwt);
            client.call("cart","save",Map.of("owner",owner,"items",List.of(),"_idempotent",true),jwt);
            return result;
        } finally { activeOrders.remove(orderId); }
    }
    private Map<String,Object> records(String operation,Map<String,Object> body) {
        if(operation.equals("list"))return Map.of("records",store.list(body.containsKey("owner")?id(body.get("owner")):null,role.equals("shipping")?"order-event":role));
        Map<String,Object> payload=new LinkedHashMap<>(map(body.get("payload")));
        if(role.equals("shipping"))payload.put("shippingStatus","PROCESSING");
        return store.put(id(body.get("id")),id(body.get("owner")),String.valueOf(body.getOrDefault("kind",role)),payload);
    }
    private Map<String,Object> review(String operation,Map<String,Object> body){
        String productId=id(body.get("productId"));
        if(operation.equals("list"))return Map.of("records",store.list(null,"review").stream().filter(r->productId.equals(r.get("productId"))).map(r->Map.of("rating",r.get("rating"),"text",r.get("text"),"productId",productId)).toList());
        int rating=number(body.get("rating"));String comment=String.valueOf(body.get("text")).trim();String owner=id(body.get("owner"));
        if(rating<1||rating>5||comment.length()>1000||comment.isBlank())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Review requires a rating of 1–5 and a comment");
        String reviewId=UUID.nameUUIDFromBytes((owner+":"+productId).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
        return store.put(reviewId,owner,"review",Map.of("productId",productId,"rating",rating,"text",comment));
    }
    private String owner(String jwt) throws Exception {
        if(jwt.isBlank())throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Sign in required");
        Map<String,Object> user=map(client.required("auth","verify",read(),jwt).get("user"));return id(user.get("$id"));
    }
    private void injectFault() throws InterruptedException {
        switch(fault){
            case "hard" -> throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Injected hard failure");
            case "gradual" -> Thread.sleep(Math.min(8000,45+(System.currentTimeMillis()-faultStarted)/10));
            case "cascade","partition" -> Thread.sleep(8000);
            case "spike" -> Thread.sleep(700);
            case "transient" -> Thread.sleep(300);
            default -> {}
        }
    }
    private void authorize(String value){if(!internalToken.equals(value))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Internal service required");}
    private void requireBff(){if(!role.equals("bff"))throw new ResponseStatusException(HttpStatus.NOT_FOUND,"BFF route only");}
    private static Map<String,Object> read(){return Map.of("_method","GET");}
    private static String id(Object value){String s=String.valueOf(value);if(!s.matches("[a-zA-Z0-9][a-zA-Z0-9_.-]{0,35}")||value==null)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid identifier");return s;}
    private static String orderId(Object value){String s=id(value);if(!s.matches("[a-fA-F0-9]{32}|[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid order identifier");return s;}
    private static int number(Object value){if(!(value instanceof Number n))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid number");return n.intValue();}
    @SuppressWarnings("unchecked") private static Map<String,Object> map(Object x){if(!(x instanceof Map))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid data");return (Map<String,Object>)x;}
    @SuppressWarnings("unchecked") private static List<Map<String,Object>> items(Object x){if(!(x instanceof List))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid list");return (List<Map<String,Object>>)x;}
}
