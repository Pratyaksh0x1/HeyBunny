package com.heybunni;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heybunni.resilience.AdaptiveCall;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.Map;

@Component
public class ServiceClient {
    private final ObjectMapper json;
    private final String token;
    private final ObjectProvider<ServiceClient> proxy;
    private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();

    public ServiceClient(ObjectMapper json,@Value("${heybunni.internal-token}") String token,ObjectProvider<ServiceClient> proxy) { this.json=json; this.token=token; this.proxy=proxy; }

    @AdaptiveCall
    public Map<String,Object> call(String service, String operation, Map<String,Object> body, String jwt) throws Exception {
        HttpRequest request=HttpRequest.newBuilder(URI.create(Services.url(service)+"/internal/"+operation))
            .timeout(Duration.ofSeconds(16)).header("Content-Type","application/json").header("X-HeyBunni-Internal",token)
            .header("X-User-JWT",jwt==null?"":jwt).POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build();
        HttpResponse<String> response=http.send(request,HttpResponse.BodyHandlers.ofString());
        if(response.statusCode()>=500) throw new IllegalStateException("Downstream service unavailable: "+service);
        Map<String,Object> result=json.readValue(response.body(),new TypeReference<>(){});
        if(response.statusCode()>=400) {result.put("available",false);result.put("status",response.statusCode());}
        return result;
    }

    public Map<String,Object> required(String service,String operation,Map<String,Object> body,String jwt) throws Exception {
        Map<String,Object> result=proxy.getObject().call(service,operation,body,jwt);
        if(Boolean.FALSE.equals(result.get("available"))) {
            if(result.get("status") instanceof Number code&&code.intValue()>=400&&code.intValue()<500)throw new ResponseStatusException(HttpStatus.valueOf(code.intValue()),String.valueOf(result.getOrDefault("message","Request rejected")));
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,service+" is temporarily unavailable");
        }
        return result;
    }

    public Map<String,Object> control(String service,String operation,Map<String,Object> body,String jwt,String chaosToken) throws Exception {
        HttpRequest.Builder request=HttpRequest.newBuilder(URI.create(Services.url(service)+"/internal/"+operation)).timeout(Duration.ofSeconds(4)).header("Content-Type","application/json").header("X-HeyBunni-Internal",token).header("X-User-JWT",jwt==null?"":jwt);
        if(chaosToken!=null)request.header("X-Chaos-Token",chaosToken);
        if(body==null)request.GET();else request.POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
        HttpResponse<String> response=http.send(request.build(),HttpResponse.BodyHandlers.ofString());
        if(response.statusCode()>=400)throw new ResponseStatusException(HttpStatus.valueOf(response.statusCode()),"Service control request failed");
        return json.readValue(response.body(),new TypeReference<>(){});
    }
}
