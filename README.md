# HeyBunny — Project walkthrough

**An e-commerce platform and AdaptiveFT microservices research testbed.**

## Manage administrator accounts

Run these commands in PowerShell from the project root. If upgrading from an older version, restart the backend with the updated launcher first. Account changes apply to the local SQLite database. Each person should have their own admin account.

**See who has admin access**

```powershell
python scripts/create-admin.py list
```

**Create an admin for someone new**

```powershell
python scripts/create-admin.py create --email person@example.com --name "New Admin"
```

Enter and confirm their password when prompted. Share the credentials privately. They can sign in and open the admin console.

**Give admin access to an existing customer**

```powershell
python scripts/create-admin.py grant --email person@example.com
```

They retain their existing password and shopping history. Ask them to sign in again.

**Change the current admin email**

```powershell
python scripts/create-admin.py change --email ari@admin.com --new-email newadmin@example.com
```

**Change the password**

```powershell
python scripts/create-admin.py change --email ari@admin.com --password
```

Use the account's current email. To change both, combine `--new-email` and `--password` in one command. Password entry is hidden. Existing sessions are invalidated on a change or promotion, so sign in again. The account ID and shopping records are retained when changing email. For the primary administrator, the local credentials file is updated automatically. Public signup creates a customer account.

## Project overview

HeyBunny demonstrates what happens when a real shopping workflow depends on multiple services and one or more of those services become slow, overloaded or unavailable. Visitors can shop normally or walk through a 3D Exhibition. Administrators can observe the twelve services, inject faults and compare four fault-tolerance configurations using measured local requests.

The project implements the core mechanisms described in the supplied research paper, *AdaptiveFT: An Adaptive Fault Tolerance Framework with Predictive Timeout Calibration for E-Commerce Microservices*. The local experiments verify the implemented mechanisms and their observed behavior. The paper's original Google Kubernetes Engine (GKE) experiment remains a separate replication task.

![HeyBunny storefront in Normal mode](docs/images/storefront.png)

*Screenshot 1. Actual HeyBunny storefront, including the Normal/Exhibition switch.*

### Read in this order

- Steps 1–3: Set up the project, start it and use the website.
- Steps 4–5: Understand the twelve services, Kafka and AdaptiveFT.
- Steps 6–8: Open the research console, inject a fault and run comparisons.
- Steps 9–11: Understand performance, reproduce the evidence and stop or troubleshoot the project.

### Quick links

| What | Where |
| --- | --- |
| Normal storefront | [http://127.0.0.1:5173/#top](http://127.0.0.1:5173/#top) |
| 3D Exhibition | [http://127.0.0.1:5173/#exhibition](http://127.0.0.1:5173/#exhibition) |
| Admin research console | [http://127.0.0.1:5173/#admin](http://127.0.0.1:5173/#admin) |
| Step-by-step PDF guide | [Project walkthrough PDF](output/pdf/HeyBunny_Step_by_Step_Project_Guide.pdf) |
| Detailed technical report | [AdaptiveFT validation report](output/pdf/HeyBunny_AdaptiveFT_Validation_Report.pdf) |
| Recorded test data | [Validation evidence JSON](output/pdf/HeyBunny_validation_evidence.json) |
| Algorithm assertion output | [Circuit checks](output/pdf/HeyBunny_circuit_checks.txt) |

## 1. Understand the project

### The problem

A shopping application needs a catalog, search, customer accounts, cart, stock, order processing and payment. If the payment gateway becomes slow, an order request may occupy a connection or worker while it waits. As more customers try to check out, the order and gateway resources can also become congested. This is a cascading failure.

AdaptiveFT addresses this by observing service latency and errors, adapting its circuit breaker and timeout, limiting the resources each dependency may occupy, and controlling retries. A slow or unavailable service can then be isolated while usable functions continue wherever fresh or safe cached data is available.

### The two experiences

| User | What they can do |
| --- | --- |
| Shopper | Browse 37 sample products, search, open product details, make an account, add items to a bag, place a simulated order, view reviews and recommendations, and check order or shipping history. |
| Exhibition visitor | Scroll through the curtain and golden invitation, walk around a curved 3D showroom, hover a painting to see its title and price, search for a product, and open its product page. |
| Administrator | Sign in to the research console, inspect service health and circuit state, inject controlled application faults, run load comparisons and view recorded availability and latency. |

The payment gateway calls a **local banking simulator**. Purchasing in this project has no real payment or financial transaction. SQLite is used locally so the project can run without cloud database credentials.

## 2. Start HeyBunny locally

### Step 2.1 — Install prerequisites and clone this repository

Install Git, Java 21 or newer, Maven, Node.js 22 LTS or newer with npm, and Python 3. Make sure each tool is available on your PATH.

Open a terminal where you want to save the project and replace `<REPOSITORY_URL>` with the GitHub repository link once it is published.

```sh
git clone "<REPOSITORY_URL>" HeyBunny
cd HeyBunny
```

If you already have the project files, open a terminal in the directory containing `pom.xml`, `frontend` and `scripts`. Check the installed tools.

```sh
java -version
mvn -version
node -v
npm -v
python --version
```

The working environment used Java 22, Maven 3.10.1, Node 24 and Python 3.12. Initial Maven/npm downloads and the sample-product seeding step require internet access.

### Step 2.2 — Run the development launcher

```sh
python scripts/dev.py
```

Use `python3 scripts/dev.py` if that is your Python executable. The launcher is designed for Windows, macOS and Linux and works from the clone directory without cloud credentials or environment files. Windows startup has been verified locally.

The launcher performs this sequence:

1. If the catalog database is missing, it runs the local seed script to download sample records and product images.
2. Maven builds the Spring Boot backend when its existing Java process is stopped.
3. The admin setup script creates the first local admin if one does not already exist.
4. It starts a local Kafka 3.9.1 KRaft broker, the banking simulator and the twelve-domain backend with chaos controls enabled.
5. If necessary, it installs frontend dependencies with npm.
6. It waits for the gateway to become healthy and starts the Vite server on port 5173. On Windows, it reuses existing HeyBunny services.

Keep the terminal open until the Vite URL appears. Open the [storefront](http://127.0.0.1:5173) or [admin console](http://127.0.0.1:5173/#admin). On a fresh clone, the first administrator credentials are generated in `data/admin-credentials.txt`.

### Step 2.3 — Verify the backend

Open a second PowerShell terminal in the same project root.

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/config
Invoke-RestMethod http://127.0.0.1:8080/actuator/health
Test-NetConnection 127.0.0.1 -Port 9092
```

Expected: the config reports local authentication/per-service storage, the gateway returns `UP`, and Kafka port 9092 is reachable. If the storefront loads before the API is ready, wait for the service logs and refresh it.

### Step 2.4 — Manual launch (optional)

On Windows, use the individual commands if you want to understand or start each component independently. Avoid reseeding an existing catalog unnecessarily.

```powershell
# Run seed only if the local catalog is missing.
if (!(Test-Path data/catalog.db)) { python scripts/seed-local.py }
mvn package
python scripts/create-admin.py
powershell -ExecutionPolicy Bypass -File scripts/start.ps1 -Kafka -Chaos
cd frontend
npm ci
npm run dev
```

The default compact mode keeps fourteen Spring application contexts (gateway, BFF and twelve domain roles) in one JVM to fit a local computer. On a sufficiently provisioned machine, stop the existing backend first and use the launcher with `powershell -ExecutionPolicy Bypass -File scripts/dev.ps1 -Full` to start separate JVM processes on Windows. `-NoKafka` and `-NoChaos` disable those features for development and should be omitted for research experiments.

## 3. Walk through the website

### Step 3.1 — Normal shopping

1. Start on the Home/Discover page. The featured product display rotates automatically.
2. Click **Shop** or **Explore collection**. Use a category, the search control or search collection input to find a product.
3. Click a product name or image. Its own product page displays photographs, details, price, rating and recommendations.
4. Click **Sign up** or the account icon to create a customer account. The customer role has no access to admin research controls.
5. Add a product to the bag, choose its quantity and open the shopping bag to begin checkout.
6. After a successful simulated order, open the account menu for **Orders** and shipping/notification information. A product review can also be submitted while signed in.

![Product detail page](docs/images/product.png)

*Screenshot 2. Product gallery and purchase controls on the iPhone detail route.*

The theme button switches between light and dark appearances with a circular wipe. The chosen theme is saved locally.

If a checkout fails during your demonstration, first inspect the admin console for active injected faults. Payment degradation was still configured when this guide was prepared. Clear that fault for a normal checkout demonstration, or keep it active when studying failure handling.

### Step 3.2 — Exhibition mode

1. Click **Exhibition** in the top navigation switch.
2. Scroll to open the black curtains, then the golden invitation inside its envelope.
3. Continue scrolling into the 3D gallery. The camera follows a circular path.
4. Hover over a displayed product to see a glass-like card containing its name and price. Move the cursor away to dismiss the preview.
5. Use the Exhibition **Search products** field. Select a result to move the camera to that product exhibit.
6. Click a product display to see a close-up, then open its actual product page.
7. Continue scrolling past the last product to the farewell artwork. The journey ends. Click **Normal** to return to the storefront.

![Exhibition invitation](docs/images/invitation.png)

*Screenshot 3. Scroll-driven envelope invitation.*

![Exhibition gallery](docs/images/exhibition.png)

*Screenshot 4. Three.js circular showroom, red carpet, warm spotlights and product displays.*

The optional catalog panel starts closed. Use the cube button to display it. The **4K** option raises rendering quality within the current display/GPU limits. Devices without WebGL receive a product-list fallback.

## 4. Understand the architecture

A browser request follows this path:

```text
React / Vite storefront (:5173)
             |
             v
Spring Cloud Gateway (:8080)
             |
             v
Backend for Frontend (:8081)
             |
      AdaptiveFT interception
             |
             v
12 independent service HTTP endpoints (:8100–8111)
       |                    |
       v                    v
Service-owned SQLite    Kafka order events (:9092)
                            |
          Inventory, notification, analytics, shipping

Payment service --> local Banking simulator (:8120)
```

The gateway is the public API entry point. The Backend for Frontend (BFF) coordinates requests for the customer UI. Domain services use synchronous HTTP for request/response operations and Kafka for asynchronous order events.

### Twelve services and what they do

| Port | Service | Responsibility |
| --- | --- | --- |
| 8100 | Product catalog | Product records, listing and details |
| 8101 | Search | Product queries against the catalog |
| 8102 | Cart | Customer shopping bag |
| 8103 | Order | Checkout orchestration, order history and idempotency |
| 8104 | Payment gateway | Calls the local banking simulator |
| 8105 | Inventory | Stock reservation and order events |
| 8106 | User authentication | Registration, password verification and sessions |
| 8107 | Notification | Order notifications |
| 8108 | Recommendation | Related product suggestions |
| 8109 | Analytics | Order-event records |
| 8110 | Review | Product reviews and ratings |
| 8111 | Shipping | Order processing / delivery status |

All twelve roles maintain separate SQLite records in `data`. The local Kafka broker uses the persistent topic identifier `heybunni.orders`. When a simulated order is confirmed, the order service publishes an event and the distinct inventory, notification, analytics and shipping consumer groups receive it. This decouples background work from the checkout request.

### Project folder map

| Folder or file | Purpose |
| --- | --- |
| `frontend/src/main.jsx` | Storefront routing, cart, auth, theme and modes |
| `frontend/src/components/StudioHall.jsx` | Exhibition scroll journey |
| `frontend/src/components/CircularHall.jsx` | 3D scene, display interaction and camera |
| `frontend/src/components/ExhibitSearch.jsx` | Search and navigation within the Exhibition |
| `frontend/src/components/AdminDashboard.jsx` | Live research dashboard and experiments |
| `src/main/java/com/heybunni/` | Service roles, clients, Kafka, auth and BFF |
| `src/main/java/com/heybunni/resilience/` | AdaptiveFT algorithms |
| `scripts/` | Start/stop, seed, smoke and benchmark commands |
| `data/` | Local SQLite files, Kafka state, admin credentials and comparison history |
| `logs/` | Runtime output and process records |
| `output/pdf/` | PDF validation report, test evidence and circuit checks |
| `docs/validation/` | Reproducible validation harnesses and direct circuit test |

The lowercase legacy namespace, Maven artifact and Kafka identifiers remain in internal contracts for compatibility. The customer-facing brand is HeyBunny.

## 5. Understand AdaptiveFT step by step

AdaptiveFT wraps outbound domain calls. Its goal is to avoid repeatedly sending requests into dependencies that are already overloaded.

### Module 1 — Five-state circuit breaker

| State | Meaning | Local admission |
| --- | --- | --- |
| CLOSED | Service is operating acceptably | Normal capacity |
| DEGRADED | Early signs of slowdown or errors | Half concurrent capacity |
| OPEN | Service is failing or unavailable | Reject outbound admission and attempt fallback |
| HALF_OPEN | Check whether service can recover | Approximately 20% random admission |
| RECOVERING | Reintroduce traffic carefully | 20% to 100% after successful stages |

A degraded service can progress to OPEN. After the open waiting period, limited probes determine whether recovery is safe. A failed recovery can return to OPEN. Five probe observations with at least 80% success allow local recovery stages to increase admission gradually.

The paper uses a 100-call sliding window, sensitivity multiplier 2.0, P99 latency coefficient 0.3 and degraded threshold 70% of the open threshold. The local implementation uses these parameters, bounded thresholds, decaying ten-call buckets and an additional P99 latency trigger because the paper's positive latency coefficient raises its computed threshold.

### Module 2 — Adaptive timeout

A timeout limits how long an outbound call can occupy the caller. AdaptiveFT updates a latency estimate using EWMA, then derives a timeout from P95 latency, a safety factor and anomaly score. P95 means approximately 95% of measured calls finish at or below that time. Local warm-up and timeout bounds accommodate this computer.

### Module 3 — Hybrid bulkhead

A bulkhead gives a dependency a limited share of resources. Payment, order and authentication use dedicated thread pools of 120, 80 and 60 workers. Search, recommendation, analytics and notification use bounded shared partitions of 40, 30, 20 and 10 permits. When capacity is exhausted, admission is rejected rather than allowing all incoming work to occupy resources.

### Module 4 — Retry orchestration and fallback

Eligible idempotent calls can retry under controlled conditions, with exponential backoff and jitter. The circuit state is checked before retries, and OPEN stops further outbound attempts. Public catalog, search and recommendation listing operations can use bounded cached responses. Transactional operations require fresh successful results and may report unavailable to protect order correctness.

![AdaptiveFT algorithm tab](docs/images/admin-algorithms.png)

*Screenshot 5. The built-in algorithm overview is available inside the research console.*

## 6. Open and understand the admin dashboard

### Step 6.1 — Sign in

1. Open [http://127.0.0.1:5173/#admin](http://127.0.0.1:5173/#admin).
2. Use the local administrator credentials stored in `data/admin-credentials.txt`. Use the current email and password from that file, or the credentials of an administrator created using the commands above.
3. Click **Sign in to research console**.
4. The server validates that the account has the admin role before returning monitoring or fault controls.

![Research console overview](docs/images/admin-topology.png)

*Screenshot 6. Actual reliability dashboard showing all 12 reachable services, Kafka online, event deliveries and AdaptiveFT.*

### Step 6.2 — Read the overview

- **Reachable services** shows how many of the 12 domain control endpoints answer. A reachable service can still have a simulated application fault.
- **Kafka broker** shows broker connectivity and topics. **Kafka consumer deliveries** tracks observed event deliveries.
- **Resilience mode** shows the active configuration.
- **Service topology** lists the domains and their BFF circuit states. Select a domain to see calls, rejected requests, timeout, fault status, downstream circuits and event counters.
- **Performance comparisons** configures benchmark runs and shows stored results.
- **AdaptiveFT algorithms** explains the four modules visually.

A healthy shopping workflow can still fail due to a downstream fault even when every control-plane status is reachable. Monitor both circuit state and request results.

## 7. Demonstrate a fault manually

### Step 7.1 — Prepare a healthy baseline

In the **Service topology** tab, select Payment Gateway and check **Current fault**. If it is active, clear it before making a healthy-checkout demonstration.

1. Select **Product catalog**.
2. Click **Clear fault** if one is already active.
3. On the storefront, refresh the catalog or make a product search to populate normal observations and the eligible public cache.
4. Return to the admin topology and select Product catalog again.

### Step 7.2 — Inject a hard fault

1. In the Fault injection dropdown, choose **Hard failure**.
2. Click **Inject fault**, then confirm the local injection prompt.
3. The catalog endpoint now deliberately returns HTTP 503 on affected application calls.
4. Refresh the storefront or search, then observe the catalog's live circuit counters and state.
5. AdaptiveFT can serve usable public listing results from a previously warmed cache. If a fresh product detail is required, that operation can be temporarily unavailable.

During an active fault, the exact circuit sequence depends on recent call history, timing and the number of requests. A cached response counts as available, but it is not a fresh response.

### Step 7.3 — Recover

1. Click **Clear fault**.
2. Allow healthy requests to reach the service as its circuit progresses through recovery.
3. Check that new fresh requests return data.
4. If the state is still OPEN or HALF_OPEN, continue normal probe traffic and recheck. A first fresh response is not necessarily full recovery to CLOSED.

For an automated comparison, use the next section. The runner warms each mode consistently, controls the scenario and records measured results.

## 8. Run actual comparative experiments

### Step 8.1 — Use the research dashboard

![Controlled comparison controls](docs/images/admin-comparisons.png)

*Screenshot 7. Actual Fault target, Scenario, Requests per mode and Concurrent workers controls.*

1. Open **Performance comparisons** in the research console.
2. Select **Product catalog** as the fault target.
3. Select **Hard failure** as the scenario.
4. Set **Requests per mode** to 40 and **Concurrent workers** to 4 for a starter run.
5. Click **Run comparison** and confirm.
6. Watch progress for No fault tolerance, Static breaker, Resilience4j and AdaptiveFT. Each mode is warmed, fault-injected, measured and observed during recovery.
7. Wait until the status says **Comparison complete**.
8. Review the availability and P99 charts, then the experiment details table. Use **Saved experiment** to reopen previous measurements.

The dashboard permits 10–500 requests per mode and 1–24 concurrent workers. The runner controls faults during a comparison and restores pre-existing states afterwards. **Cancel run** requests cancellation if necessary.

### Step 8.2 — Understand the results

![Measured result graphs and table](docs/images/admin-results.png)

*Screenshot 8. Recorded local catalog hard-fault comparison. AdaptiveFT remained available through cached responses.*

| Metric | How to interpret it |
| --- | --- |
| Requests | Number of measured attempts per mode |
| Fresh | Successful responses from the live dependency |
| Cached served | Available responses provided through fallback cache |
| Fallback attempts | Fallback-handling attempts, including unsuccessful ones |
| Failed | Unavailable attempts |
| Availability | (Fresh + usable fallback) / attempts × 100 |
| Mean ms | Average duration of measured attempts |
| P99 ms | 99th-percentile attempt latency, including failures |
| Req/s | Measured attempts divided by elapsed test time |
| First fresh recovery | Time from fault clearing to the first fresh successful probe |

A fast error is still a failure. High availability can include cached reads. First fresh recovery measures a local observed response, so the result alone cannot establish complete recovery or the paper's overall MTTR.

### Step 8.3 — Run the same scenarios from PowerShell

From the project root, with the services online:

```powershell
python scripts/compare.py --target payment --fault hard --requests 24 --concurrency 8
python scripts/compare.py --target payment --fault gradual --requests 36 --concurrency 12
python scripts/compare.py --target inventory --fault cascade --requests 24 --concurrency 12
python scripts/compare.py --target payment --fault partition --requests 24 --concurrency 12
python scripts/compare.py --target payment --fault spike --requests 48 --concurrency 16
python scripts/compare.py --target payment --fault simultaneous --requests 24 --concurrency 12
python scripts/compare.py --target catalog --fault hard --requests 60 --concurrency 12
```

Run these sequentially, as only one comparison can control the cluster at a time. Results are persisted in `data/research-comparisons.json` and rendered in the dashboard.

The local fault classes represent HTTP 503 or delay-based simulations. The current simultaneous runner faults payment and catalog together; the supplementary recorded S6 test separately targeted payment, inventory and search.

## 9. Review the measured validation results

The following are observations recorded on 18 December 2026 from the Windows local testbed (Intel i7-11800H, 16 GB RAM, compact Java runner, SQLite, one Kafka broker). These numbers are the results of the implemented project.

### Functional verification

| Check | Recorded result |
| --- | --- |
| Gateway, BFF and twelve domain control endpoints | 12/12 domains reachable |
| Full customer workflow | Registration, cart, simulated order, idempotency, reviews, shipping, notification, logout passed |
| Kafka | 1 acknowledged publish and 4 consumer deliveries |
| Customer attempts to access admin status | HTTP 403 |
| Direct compiled circuit/timeout/admission checks | 14 passed |
| Four-mode comparisons | 7 completed; 960 measured internal probes |

### Mixed gateway load

The public workload included catalog, search, product detail, recommendations and reviews with concurrent HTTP workers and synthetic User-Agent headers.

| Concurrent workers | Requests | Fresh responses | P99 latency | Throughput |
| --- | --- | --- | --- | --- |
| 10 | 200 | 100% | 30.7 ms | 686.3 req/s |
| 25 | 250 | 100% | 42.7 ms | 918.8 req/s |
| 50 | 300 | 100% | 90.6 ms | 870.1 req/s |
| 100 | 400 | 98.75% | 72.7 ms | 937.6 req/s |

![Measured worker and latency chart](docs/images/load-chart.png)

*Figure 1. Actual local gateway throughput and tail latency at four concurrency levels.*

These were short HTTP request bursts. At 100 workers, five product-detail requests failed. The results describe observed request pressure and do not equate to 100 sustained human browser sessions.

### Key fault experiments

- **Catalog hard failure:** AdaptiveFT served 60/60 usable cached listing results (0/60 fresh). The other three modes returned 0/60 available.
- **Payment spike:** AdaptiveFT returned 48/48 fresh order dependency probes. Static returned 46/48 and Resilience4j 39/48.
- **Simultaneous payment/inventory/search hard faults:** 150 public read requests with 25 workers were 100% available and 80% fresh. The 30 search calls were cached, and the remaining browse calls were fresh. This test did not execute checkout.
- **Authenticated concurrency:** 10/10 complete login/read/logout workflows at 10 workers; 17/25 complete workflows at 25 workers. Four logins and four logouts failed at the higher level. All reads from authenticated sessions succeeded.

The full report includes each scenario's four-mode rows, P99 values, first fresh recovery, charts, screenshots and traceable run IDs.

### How closely does this match the research paper?

The implementation includes twelve domain roles, Kafka, the five-state circuit breaker, adaptive thresholds, predictive timeout, hybrid bulkheads and hierarchical retry. These mechanisms have local implementation and test evidence.

The original manuscript reports 99.92% availability, 94.7% cascade containment and 67.3% MTTR improvement in a 16-node GKE experiment with an original traffic trace, three replicas per service, 2,800 requests/second and 48-hour operation. The current work has not reproduced that environment or those numerical findings. The local comparison is evidence of implemented behavior under the tested workloads.

## 10. Repeat the research validation

### Step 10.1 — Functional smoke test

With the local platform online and faults cleared for the normal case:

```powershell
python scripts/smoke.py
```

Expected: gateway/BFF/services UP, live catalog, successful synthetic customer workflow, simulated order confirmation, duplicate-order protection, review, notifications, shipping and logout. The isolated test customer and simulated order remain as local demonstration data.

### Step 10.2 — Simple gateway load test

```powershell
python scripts/benchmark.py --requests 400 --concurrency 100
```

This command measures the catalog endpoint only, prints actual fresh-response success, P99 and throughput. Its workload differs from the mixed five-endpoint workload graphed above.

### Step 10.3 — Full recorded validation methodology

The original local harnesses are preserved in `docs/validation`. Run these from the project root after starting the server. They read the ignored admin credential file and do not print the password.

```powershell
python docs/validation/run_validation.py
python docs/validation/verify_sessions.py
```

The first script runs the smoke workflow, seven controlled comparisons, the mixed gateway bursts and the triple fault/recovery test. It temporarily controls fault states and restores the previous settings. The second uses the isolated smoke account for authenticated concurrency and expires remaining synthetic test sessions. Review the recorded errors and outcomes in `data/validation-runs/latest.json`; the report's original evidence remains separately archived under `output/pdf`.

### Step 10.4 — Direct circuit verification

Build the backend first, then compile and run the direct Java assertion harness:

```powershell
New-Item -ItemType Directory -Force tmp/circuit-checks | Out-Null
javac -cp target/classes -d tmp/circuit-checks docs/validation/CircuitVerification.java
java -cp "target/classes;tmp/circuit-checks" CircuitVerification
```

Expected: fourteen PASS checks for state transitions, admission, rejection, recovery, timeout adjustment and threshold bounds. The random HALF_OPEN probe count varies from run to run.

## 11. Stop, restart or troubleshoot

### Stop the project

In the launcher terminal press **Ctrl+C**. On macOS and Linux, this also stops the services started by the launcher. On Windows, from the project root, stop Java and the banking simulator, then Kafka.

```powershell
powershell -ExecutionPolicy Bypass -File scripts/stop.ps1
powershell -ExecutionPolicy Bypass -File scripts/stop-kafka.ps1
```

The scripts stop the matching local processes. They retain SQLite and Kafka data. Restart with the Step 2 launcher.

### Common issues

| Observed issue | Check or action |
| --- | --- |
| Storefront opens with no products | Check port 8080 and backend initialization; look for catalog fault; if catalog was never seeded, run Step 2. |
| Checkout temporarily unavailable | Inspect Payment/Inventory/Order circuits and clear intentional faults for a healthy demo. |
| Kafka offline | Check port 9092 and logs/kafka.log, start Kafka with the normal launcher. |
| Admin access denied | Sign in with the admin credentials file, not a normal customer account. The API verifies role server-side. |
| Run comparison disabled | Verify chaos controls, admin access, and that another comparison is not running. |
| Service circuit OPEN after clearing fault | Wait for probes and recovery; check fresh results rather than assuming the status immediately closes. |
| Exhibition cannot render | Use its list fallback or a WebGL-capable browser; turn off 4K if performance is poor. |
| Port already in use | Inspect the local listener with Get-NetTCPConnection. Stop only the project's recorded processes if a restart is needed. |
| Backend startup fails | Check logs/compact.log and logs/compact.err.log, plus installed Java/Maven versions. If Maven cannot rename the JAR, stop the running backend with scripts/stop.ps1 before rebuilding. |

### Local data and deployment notes

The project intentionally runs with SQLite and a simulated banking API. The local launcher requires no environment file or external database credentials. A faithful distributed research replication requires separate infrastructure, actual infrastructure fault injection, original trace access and sustained testing.

For research details, numerical tables, scope and verification evidence, see the [19-page technical validation report](output/pdf/HeyBunny_AdaptiveFT_Validation_Report.pdf).
