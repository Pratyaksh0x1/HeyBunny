package com.heybunni;

import java.util.List;
import java.util.Map;

public final class Services {
    private Services() {}

    public static final List<String> DOMAINS = List.of("catalog", "search", "cart", "order", "payment", "inventory", "auth", "notification", "recommendation", "analytics", "review", "shipping");
    public static final Map<String, Integer> BASELINE = Map.ofEntries(Map.entry("catalog", 12), Map.entry("order", 28), Map.entry("payment", 45), Map.entry("inventory", 18), Map.entry("auth", 9), Map.entry("notification", 6), Map.entry("search", 31));
    public static final Map<String, Integer> CAPACITY = Map.ofEntries(Map.entry("payment",120), Map.entry("order",80), Map.entry("auth",60), Map.entry("search",40), Map.entry("recommendation",30), Map.entry("analytics",20), Map.entry("notification",10));
    public static final List<String> DEDICATED = List.of("payment", "order", "auth");

    public static String url(String role) {
        String configured = System.getenv("SERVICE_" + role.toUpperCase() + "_URL");
        if (configured != null && !configured.isBlank()) return configured;
        if (role.equals("banking")) return "http://127.0.0.1:8120";
        int index = DOMAINS.indexOf(role);
        if (index < 0) return "http://127.0.0.1:8081";
        return "http://127.0.0.1:" + (8100 + index);
    }
}
