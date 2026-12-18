import com.heybunni.resilience.AdaptiveCircuit;
import java.util.Map;
public class CircuitVerification {
  static void check(boolean c, String label) { if(!c) throw new AssertionError(label); System.out.println("PASS "+label); }
  public static void main(String[] args) throws Exception {
    AdaptiveCircuit circuit = new AdaptiveCircuit(45,25);
    for(int i=0;i<5;i++) circuit.record(45,false);
    check(circuit.state()==AdaptiveCircuit.State.CLOSED,"Five successful warm-up calls leave circuit CLOSED");
    check(circuit.timeoutMillis()==1000,"Local timeout lower bound is 1000 ms after warm-up");
    check(circuit.acquire(2)&&circuit.acquire(2)&&!circuit.acquire(2),"Capacity admission rejects overflow");
    circuit.release();circuit.release();
    circuit.record(210,false);
    check(circuit.state()==AdaptiveCircuit.State.DEGRADED,"Latency-only degradation triggers DEGRADED");
    check(circuit.acquire(4)&&circuit.acquire(4)&&!circuit.acquire(4),"DEGRADED admits at most half concurrent capacity");
    circuit.release(); circuit.release();
    for(int i=0;i<50&&circuit.state()!=AdaptiveCircuit.State.OPEN;i++) circuit.record(100,true);
    check(circuit.state()==AdaptiveCircuit.State.OPEN,"High error rate trips OPEN");
    check(!circuit.acquire(100),"OPEN rejects an outbound admission");
    Thread.sleep(40);
    check(circuit.state()==AdaptiveCircuit.State.HALF_OPEN,"Open wait transitions to HALF_OPEN");
    int allowed=0;for(int i=0;i<1000;i++)if(circuit.acquire(100)){allowed++;circuit.release();}
    check(allowed>=100&&allowed<=300,"HALF_OPEN 20% random admission observed: "+allowed+"/1000");
    for(int i=0;i<5;i++)circuit.record(45,false);
    check(circuit.state()==AdaptiveCircuit.State.RECOVERING,"Five successful probes enter RECOVERING");
    for(int i=0;i<20;i++)circuit.record(45,false);
    check(circuit.state()==AdaptiveCircuit.State.CLOSED,"Four successful recovery stages restore CLOSED");
    AdaptiveCircuit timeout=new AdaptiveCircuit(45,3000);
    for(int i=0;i<5;i++)timeout.record(45,false);
    int initial=timeout.timeoutMillis();
    for(int i=0;i<20;i++)timeout.record(2200,false);
    int adjusted=timeout.timeoutMillis();
    check(adjusted>initial,"EWMA timeout adjusts with sustained slow observations: "+initial+" -> "+adjusted+" ms");
    Map<String,Object> m=timeout.metrics();
    double open=((Number)m.get("openThreshold")).doubleValue(), degraded=((Number)m.get("degradedThreshold")).doubleValue();
    check(Math.abs(degraded-.7*open)<1e-8,"Degraded threshold is 70% of open threshold");
    check(open>=.1&&open<=.95,"Open threshold remains within implementation bounds");
    System.out.println("SUMMARY "+m);
  }
}
