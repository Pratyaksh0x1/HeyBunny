package com.heybunni.resilience;

import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

public final class AdaptiveCircuit {
    public enum State { CLOSED, DEGRADED, OPEN, HALF_OPEN, RECOVERING }
    private record Sample(double millis, boolean failed) {}
    private final Deque<Sample> window = new ArrayDeque<>(100);
    private double baseline;
    private final long waitMillis;
    private State state = State.CLOSED;
    private long openedAt;
    private int probes, successes, recoveryPercent = 20, total, rejected, inFlight;
    private double p95, p99, ewma, score, openThreshold = .5, degradedThreshold = .35, errorRate;
    private int transitions;
    private int healthyWarmup;
    private double warmupPeak;

    public AdaptiveCircuit(double baseline, long waitMillis) {
        this.baseline = baseline; this.waitMillis = waitMillis; this.ewma = baseline;
    }

    public synchronized State state() {
        if (state == State.OPEN && System.currentTimeMillis() - openedAt >= waitMillis) transition(State.HALF_OPEN);
        return state;
    }

    public synchronized boolean acquire(int capacity) {
        State current = state();
        int percentage = current == State.HALF_OPEN ? 20 : current == State.RECOVERING ? recoveryPercent : 100;
        int limit = current == State.DEGRADED ? Math.max(1, capacity / 2) : capacity;
        if (current == State.OPEN || inFlight >= limit || ThreadLocalRandom.current().nextInt(100) >= percentage) {
            rejected++; return false;
        }
        inFlight++; return true;
    }

    public synchronized void release() { inFlight = Math.max(0, inFlight - 1); }
    public synchronized void reject() { rejected++; }
    public synchronized int timeoutMillis() { return healthyWarmup < 5 ? 5000 : (int)Math.max(1000, Math.min(15_000, ewma * 1.25 + 50 * score)); }

    public synchronized void record(double duration, boolean failed) {
        total++;
        if (!failed && healthyWarmup < 5) {
            warmupPeak = Math.max(warmupPeak, duration);
            healthyWarmup++;
            if (healthyWarmup == 5) baseline = Math.max(baseline, warmupPeak);
        }
        if (window.size() == 100) window.removeFirst();
        window.addLast(new Sample(duration, failed));
        double[] sorted = window.stream().mapToDouble(Sample::millis).sorted().toArray();
        p95 = percentile(sorted, .95); p99 = percentile(sorted, .99);
        double average = Arrays.stream(sorted).average().orElse(baseline);
        double sigma = Math.sqrt(Arrays.stream(sorted).map(v -> Math.pow(v - average, 2)).average().orElse(0));
        score = sigma == 0 ? 0 : clamp((p99 - average) / sigma, 0, 1);
        ewma = .125 * p95 + .875 * ewma;
        errorRate = window.stream().filter(Sample::failed).count() / (double)window.size();
        Sample[] samples=window.toArray(Sample[]::new);
        double weighted=0,weightedSquare=0,weightSum=0;
        int buckets=(samples.length+9)/10;
        for(int bucket=0;bucket<buckets;bucket++){
            int end=samples.length-bucket*10,start=Math.max(0,end-10),failures=0;
            for(int index=start;index<end;index++)if(samples[index].failed())failures++;
            double rate=failures/(double)(end-start),weight=Math.pow(.85,bucket)*(end-start);
            weighted+=weight*rate;weightedSquare+=weight*rate*rate;weightSum+=weight;
        }
        double mu=weighted/weightSum;
        double errorSigma=Math.sqrt(Math.max(0,weightedSquare/weightSum-mu*mu));
        double deviation = Math.max(0, p99 / baseline - 1);
        openThreshold = clamp(mu + 2 * errorSigma + .3 * deviation, .1, .95);
        degradedThreshold = .7 * openThreshold;
        if (state == State.OPEN) return;
        if (state == State.HALF_OPEN || state == State.RECOVERING) {
            probes++; if (!failed) successes++;
            if (probes >= 5) {
                if (successes / (double)probes < .8) transition(State.OPEN);
                else if (state == State.HALF_OPEN) transition(State.RECOVERING);
                else { recoveryPercent = Math.min(100, recoveryPercent + 20); if (recoveryPercent == 100) transition(State.CLOSED); }
                probes = 0; successes = 0;
            }
            return;
        }
        if (window.size() < 5) return;
        // The paper's positive latency term raises its threshold; use a separate latency signal for early warning.
        if (errorRate >= openThreshold || errorRate >= .8) transition(State.OPEN);
        else if (errorRate >= degradedThreshold || (healthyWarmup >= 5 && p99 > baseline * 2.5)) transition(State.DEGRADED);
        else if (state == State.DEGRADED && errorRate < .5 * degradedThreshold && p99 <= baseline * 1.5) transition(State.CLOSED);
    }

    private void transition(State next) {
        if (next == state) return;
        state = next; transitions++; probes = 0; successes = 0;
        if (next == State.OPEN) openedAt = System.currentTimeMillis();
        if (next == State.RECOVERING) recoveryPercent = 20;
        if (next == State.CLOSED) window.clear();
    }

    private static double percentile(double[] values, double p) { return values[Math.max(0, (int)Math.ceil(values.length * p) - 1)]; }
    private static double clamp(double x, double min, double max) { return Math.max(min, Math.min(max, x)); }
    public synchronized Map<String,Object> metrics() {
        Map<String,Object> m = new LinkedHashMap<>();
        m.put("state", state().name()); m.put("requests", total); m.put("rejected", rejected); m.put("inFlight", inFlight);
        m.put("p95", p95); m.put("p99", p99); m.put("errorRate", errorRate); m.put("openThreshold", openThreshold); m.put("degradedThreshold", degradedThreshold);
        m.put("timeoutMs", timeoutMillis()); m.put("anomalyScore", score); m.put("transitions", transitions); m.put("admissionPercent", state == State.RECOVERING ? recoveryPercent : state == State.HALF_OPEN ? 20 : state == State.OPEN ? 0 : state == State.DEGRADED ? 50 : 100);
        return m;
    }
}
