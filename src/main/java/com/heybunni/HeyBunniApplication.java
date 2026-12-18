package com.heybunni;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@SpringBootApplication
public class HeyBunniApplication {
    public static void main(String[] args) {
        if (Arrays.asList(args).contains("--heybunni.compact=true")) {
            List<String> roles=new ArrayList<>(Services.DOMAINS);roles.add("bff");roles.add("gateway");
            for(String role:roles){
                List<String> options=new ArrayList<>(Arrays.asList(args));
                int port=role.equals("bff")?8081:role.equals("gateway")?8080:8100+Services.DOMAINS.indexOf(role);
                options.add("--server.port="+port);options.add("--heybunni.role="+role);options.add("--spring.application.name="+role);options.add("--spring.kafka.consumer.group-id="+role);
                if(role.equals("gateway"))options.add("--spring.profiles.active=gateway");
                SpringApplication.run(HeyBunniApplication.class, options.toArray(String[]::new));
            }
        } else SpringApplication.run(HeyBunniApplication.class, args);
    }
}
