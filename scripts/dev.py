"""Start the local HeyBunny stack from any clone directory."""
import argparse
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
JAR = ROOT / "target" / "heybunni-1.0.0-SNAPSHOT.jar"
PROCESSES = []


def listening(port):
    with socket.socket() as sock:
        sock.settimeout(0.5)
        return sock.connect_ex(("127.0.0.1", port)) == 0


def wait_until(check, label, seconds=120):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        failed = [process for process in PROCESSES if process.poll() is not None]
        if failed:
            raise RuntimeError(f"{label}: a local service exited. Inspect the logs directory.")
        if check():
            return
        time.sleep(1)
    raise RuntimeError(f"Timed out waiting for {label}. Inspect the logs directory.")


def gateway_healthy():
    try:
        with urllib.request.urlopen("http://127.0.0.1:8080/actuator/health", timeout=2) as response:
            return json.load(response).get("status") == "UP"
    except (OSError, ValueError):
        return False


def run(command, **kwargs):
    subprocess.run(command, cwd=ROOT, check=True, **kwargs)


def service(name, command):
    log = ROOT / "logs" / f"{name}.log"
    with log.open("w", encoding="utf-8") as output:
        process = subprocess.Popen(command, cwd=ROOT, stdout=output, stderr=subprocess.STDOUT,
                                   start_new_session=True)
    PROCESSES.append(process)
    return process


def stop_services():
    for process in reversed(PROCESSES):
        if process.poll() is None:
            process.terminate()
    for process in reversed(PROCESSES):
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def start_posix():
    for tool in ("java", "mvn", "node", "npm"):
        if not shutil.which(tool):
            raise RuntimeError(f"Install {tool} and make sure it is available on PATH.")
    occupied = [port for port in (8080, 8081, *range(8100, 8112), 8120, 9092, 9093, 5173) if listening(port)]
    if occupied:
        raise RuntimeError(f"Ports already in use: {', '.join(map(str, occupied))}. Stop the existing local stack first.")
    (ROOT / "logs").mkdir(exist_ok=True)
    if not (ROOT / "data" / "catalog.db").exists():
        run([sys.executable, "scripts/seed-local.py"])
    run(["mvn", "-q", "package"])
    run([sys.executable, "scripts/create-admin.py"])

    libs = ROOT / "data" / "kafka-libs"
    if not (libs / "kafka_2.13-3.9.1.jar").exists():
        run(["mvn", "-q", "-f", "scripts/kafka-pom.xml", "dependency:copy-dependencies",
             f"-DoutputDirectory={libs}", "-DincludeScope=runtime"])
    classpath = str(libs / "*")
    if not (ROOT / "data" / "kafka" / "meta.properties").exists():
        result = subprocess.check_output(["java", "-Xmx128m", "-cp", classpath, "kafka.tools.StorageTool", "random-uuid"],
                                         cwd=ROOT, text=True)
        run(["java", "-Xmx256m", "-cp", classpath, "kafka.tools.StorageTool", "format",
             "-t", result.strip().splitlines()[-1], "-c", "scripts/kafka.properties"])
    service("kafka", ["java", "-Xms64m", "-Xmx256m", "-XX:+UseSerialGC", "-XX:ActiveProcessorCount=2",
                      "-cp", classpath, "kafka.Kafka", "scripts/kafka.properties"])
    wait_until(lambda: listening(9092), "Kafka broker")
    service("banking", [sys.executable, "scripts/banking.py"])
    wait_until(lambda: listening(8120), "banking simulator")
    service("compact", ["java", "-Xms96m", "-Xmx512m", "-XX:+UseSerialGC", "-Xss512k",
                        "-XX:ActiveProcessorCount=4", "-jar", str(JAR), "--heybunni.compact=true",
                        "--heybunni.kafka-enabled=true", "--heybunni.chaos-enabled=true",
                        "--heybunni.resilience-mode=adaptive"])
    wait_until(gateway_healthy, "HeyBunny gateway")

    frontend = ROOT / "frontend"
    if not (frontend / "node_modules").exists():
        subprocess.run(["npm", "ci"], cwd=frontend, check=True)
    print("Storefront: http://127.0.0.1:5173", flush=True)
    print("Admin:      http://127.0.0.1:5173/#admin", flush=True)
    subprocess.run(["npm", "run", "dev", "--", "--strictPort"], cwd=frontend, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    if os.name == "nt":
        return subprocess.call(["powershell", "-ExecutionPolicy", "Bypass", "-File", str(ROOT / "scripts" / "dev.ps1")], cwd=ROOT)
    try:
        start_posix()
    except KeyboardInterrupt:
        print("\nStopping HeyBunny...")
    except (RuntimeError, OSError, subprocess.CalledProcessError) as error:
        print(f"Startup failed: {error}", file=sys.stderr)
        return 1
    finally:
        stop_services()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
