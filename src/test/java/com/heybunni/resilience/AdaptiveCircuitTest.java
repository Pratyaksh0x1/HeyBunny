package com.heybunni.resilience;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AdaptiveCircuitTest {
    @Test void hardFailuresOpenTheCircuitAndRecoveryNeedsSuccessfulProbes() throws Exception {
        AdaptiveCircuit circuit=new AdaptiveCircuit(20,10);
        for(int i=0;i<5;i++)circuit.record(20,true);
        assertEquals(AdaptiveCircuit.State.OPEN,circuit.state());
        Thread.sleep(20);
        assertEquals(AdaptiveCircuit.State.HALF_OPEN,circuit.state());
        for(int i=0;i<5;i++)circuit.record(20,false);
        assertEquals(AdaptiveCircuit.State.RECOVERING,circuit.state());
        for(int i=0;i<20;i++)circuit.record(20,false);
        assertEquals(AdaptiveCircuit.State.CLOSED,circuit.state());
    }

    @Test void sustainedLatencyCanTriggerDegradedWithoutErrors() {
        AdaptiveCircuit circuit=new AdaptiveCircuit(20,3000);
        for(int i=0;i<10;i++)circuit.record(20,false);
        for(int i=0;i<5;i++)circuit.record(180,false);
        assertEquals(AdaptiveCircuit.State.DEGRADED,circuit.state());
        assertEquals(0.0,circuit.metrics().get("errorRate"));
        assertEquals(50,circuit.metrics().get("admissionPercent"));
    }
}
