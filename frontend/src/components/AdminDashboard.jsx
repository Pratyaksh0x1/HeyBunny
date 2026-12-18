import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CircleAlert,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Play,
  RefreshCw,
  Server,
  Shield,
  Timer,
  X,
} from "lucide-react";
import SpotlightCard from "./reactbits/SpotlightCard.jsx";

const names = {
  catalog: "Product catalog",
  search: "Search",
  cart: "Cart",
  order: "Order",
  payment: "Payment gateway",
  inventory: "Inventory",
  auth: "User authentication",
  notification: "Notification",
  recommendation: "Recommendation",
  analytics: "Analytics",
  review: "Review",
  shipping: "Shipping",
};
const faults = {
  none: "Clear fault",
  hard: "Hard failure",
  gradual: "Gradual latency degradation",
  cascade: "Cascade trigger",
  partition: "Network partition (delay simulation)",
  spike: "Load spike",
  transient: "Transient failure",
  simultaneous: "Simultaneous outages",
};
const modes = {
  none: "No fault tolerance",
  static: "Static breaker",
  resilience4j: "Resilience4j",
  adaptive: "AdaptiveFT",
};
const colors = {
  none: "#9298aa",
  static: "#e89646",
  resilience4j: "#54a4ed",
  adaptive: "#9277ff",
};
const pretty = (v, d = 1) =>
  typeof v === "number" && Number.isFinite(v) ? v.toFixed(d) : "—";
const StateTag = ({ state }) => (
  <span
    className={
      "research-state " + String(state).toLowerCase().replaceAll(" ", "_")
    }
  >
    {state || "UNKNOWN"}
  </span>
);

export default function AdminDashboard({ token, user, theme, onClose }) {
  const [live, setLive] = useState(null),
    [runs, setRuns] = useState({ history: [], current: {} }),
    [error, setError] = useState(""),
    [selected, setSelected] = useState("catalog"),
    [fault, setFault] = useState("hard"),
    [count, setCount] = useState(40),
    [concurrency, setConcurrency] = useState(4),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(null),
    [tab, setTab] = useState("overview"),
    [historyId, setHistoryId] = useState("");
  const api = async (path, body) => {
    const res = await fetch("/api/admin" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", "X-User-JWT": token },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Admin API unavailable");
    return data;
  };
  const refresh = async () => {
    try {
      const [status, comparisons] = await Promise.all([
        api("/status"),
        api("/comparisons"),
      ]);
      setLive(status);
      setRuns(comparisons);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 2200);
    return () => clearInterval(timer);
  }, [token]);
  const services = live?.services || [],
    circuits = live?.bffCircuits || {},
    active = services.find((s) => s.service === selected),
    up = services.filter((s) => s.health === "UP").length;
  const allEvents = services.reduce(
    (a, s) => ({
      published: a.published + (s.events?.published || 0),
      consumed: a.consumed + (s.events?.consumed || 0),
      errors: a.errors + (s.events?.errors || 0),
    }),
    { published: 0, consumed: 0, errors: 0 },
  );
  const shownRun =
    runs.running && runs.current?.results?.length
      ? runs.current
      : runs.history?.find((run) => run.id === historyId) ||
        runs.history?.[0] ||
        runs.current;
  const rows = shownRun?.results || [];
  const maxP99 = Math.max(1, ...rows.map((r) => r.p99Millis));
  async function action(path, body) {
    setBusy(true);
    try {
      await api(path, body);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }
  return (
    <motion.section
      className="research-dashboard"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
    >
      <header className="research-header">
        <div>
          <button className="research-back" onClick={onClose}>
            <ArrowLeft size={18} /> Back to store
          </button>
          <div className="research-brand">
            <span>HB</span> Research console
          </div>
        </div>
        <div className="research-header-right">
          <span className="research-live">
            <i /> LIVE LOCAL TESTBED
          </span>
          <span className="research-admin">
            <Shield size={16} /> {user.name}
          </span>
        </div>
      </header>
      <main className="research-main">
        <div className="research-intro">
          <div>
            <div className="research-kicker">
              ADAPTIVEFT / RESEARCH OPERATIONS
            </div>
            <h1>
              Reliability dashboard<span>.</span>
            </h1>
            <p>
              Observe actual requests, service health, Kafka events and
              controlled fault experiments across the twelve-service platform.
            </p>
          </div>
          <button className="research-secondary" onClick={refresh}>
            <RefreshCw size={17} /> Refresh
          </button>
        </div>
        {error && (
          <div className="research-error">
            <CircleAlert size={19} />
            {error}
          </div>
        )}
        <div className="research-kpis">
          <SpotlightCard
            theme={theme}
            spotlightColor="#9b83fa"
            className="research-kpi"
          >
            <Server />
            <span>Reachable services</span>
            <strong>
              {up}
              <small>/12</small>
            </strong>
            <p>Live control endpoints</p>
          </SpotlightCard>
          <SpotlightCard
            theme={theme}
            spotlightColor="#77cba3"
            className="research-kpi"
          >
            <Activity />
            <span>Kafka broker</span>
            <strong>{live?.kafka?.reachable ? "Online" : "Offline"}</strong>
            <p>
              {allEvents.published} events acknowledged ·{" "}
              {live?.kafka?.topics?.length || 0} topics
            </p>
          </SpotlightCard>
          <SpotlightCard
            theme={theme}
            spotlightColor="#69a6ef"
            className="research-kpi"
          >
            <Database />
            <span>Kafka consumer deliveries</span>
            <strong>{allEvents.consumed}</strong>
            <p>{allEvents.errors} producer errors</p>
          </SpotlightCard>
          <SpotlightCard
            theme={theme}
            spotlightColor="#a38cff"
            className="research-kpi"
          >
            <Cpu />
            <span>Resilience mode</span>
            <strong>{modes[live?.mode] || "—"}</strong>
            <p>{runs.running ? runs.progress : "Monitoring live"}</p>
          </SpotlightCard>
        </div>
        <nav className="research-tabs" aria-label="Research navigation">
          {[
            ["overview", "Service topology", GitBranch],
            ["comparison", "Performance comparisons", BarChart3],
            ["framework", "AdaptiveFT algorithms", Layers],
          ].map(([key, label, Icon]) => (
            <button
              key={key}
              className={tab === key ? "selected" : ""}
              onClick={() => setTab(key)}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>
        <AnimatePresence mode="wait">
          {tab === "overview" && (
            <motion.div
              key="overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="research-overview"
            >
              <div className="research-panel">
                <div className="research-panel-title">
                  <div>
                    <h2>Service topology</h2>
                    <p>
                      Independent HTTP domains and their current BFF circuits.
                    </p>
                  </div>
                  <span className="research-live">
                    <i /> {up} reachable
                  </span>
                </div>
                <div className="research-gateway">
                  <Shield size={19} />
                  <span>Spring Cloud Gateway</span>
                  <ArrowRight size={17} />
                  <span>Backend for frontend</span>
                </div>
                <div className="research-service-grid">
                  {Object.entries(names).map(([key, label], i) => {
                    const s = services.find((x) => x.service === key),
                      c = circuits[key];
                    return (
                      <motion.button
                        key={key}
                        className={
                          "research-service " +
                          (selected === key ? "selected" : "")
                        }
                        whileHover={{ y: -4 }}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.025 }}
                        onClick={() => setSelected(key)}
                      >
                        <div>
                          <span
                            className={
                              "service-dot " +
                              (s?.health === "UP" ? "up" : "down")
                            }
                          />
                          <span>{label}</span>
                        </div>
                        <div>
                          <StateTag state={c?.state} />
                          <span className="service-ms">
                            {pretty(c?.p99, 0)} ms
                          </span>
                        </div>
                        <small>
                          {s?.fault && s.fault !== "none"
                            ? faults[s.fault]
                            : s?.health || "Connecting"}
                        </small>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
              <aside className="research-panel research-fault">
                <h2>{names[selected]}</h2>
                <p>Selected service · {active?.health || "Connecting"}</p>
                <div className="research-metric-pairs">
                  <div>
                    <span>BFF circuit</span>
                    <StateTag state={circuits[selected]?.state} />
                  </div>
                  <div>
                    <span>Calls observed</span>
                    <strong>{circuits[selected]?.requests ?? "—"}</strong>
                  </div>
                  <div>
                    <span>Rejected</span>
                    <strong>{circuits[selected]?.rejected ?? "—"}</strong>
                  </div>
                  <div>
                    <span>Timeout</span>
                    <strong>
                      {pretty(circuits[selected]?.timeoutMs, 0)} ms
                    </strong>
                  </div>
                  <div>
                    <span>Kafka deliveries</span>
                    <strong>{active?.events?.consumed ?? 0}</strong>
                  </div>
                </div>
                <h3>Fault injection</h3>
                <p>Simulated failures on the local domain endpoint.</p>
                <select
                  value={fault}
                  onChange={(e) => setFault(e.target.value)}
                >
                  {Object.entries(faults)
                    .filter(([key]) => key !== "simultaneous" && key !== "none")
                    .map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                </select>
                <button
                  className="research-danger"
                  disabled={busy || runs.running || !live?.chaosEnabled}
                  onClick={() =>
                    setConfirm({
                      path: "/fault",
                      body: { service: selected, fault },
                      message: `Inject ${faults[fault]} into ${names[selected]}?`,
                    })
                  }
                >
                  <CircleAlert size={17} /> Inject fault
                </button>
                <button
                  className="research-secondary full"
                  disabled={busy || runs.running}
                  onClick={() =>
                    action("/fault", { service: selected, fault: "none" })
                  }
                >
                  Clear fault
                </button>
                <p className="research-subtle">
                  Current fault:{" "}
                  {faults[active?.fault] || active?.fault || "Unknown"}
                </p>
                <h3>Downstream circuits</h3>
                {Object.entries(active?.circuits || {}).filter(
                  ([, c]) => c.requests > 0 || c.rejected > 0,
                ).length ? (
                  Object.entries(active.circuits)
                    .filter(([, c]) => c.requests > 0 || c.rejected > 0)
                    .map(([name, c]) => (
                      <div className="research-edge" key={name}>
                        <span>{names[name] || name}</span>
                        <StateTag state={c.state} />
                      </div>
                    ))
                ) : (
                  <p className="research-subtle">
                    No observed downstream calls yet.
                  </p>
                )}
              </aside>
            </motion.div>
          )}
          {tab === "comparison" && (
            <motion.div
              key="compare"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <div className="research-panel research-experiment">
                <div>
                  <h2>Controlled load comparison</h2>
                  <p>
                    Run four modes using the same local workload, fault target
                    and request count. Results are computed from measured
                    responses.
                  </p>
                </div>
                <div className="research-form">
                  <label>
                    Fault target
                    <select
                      value={selected}
                      onChange={(e) => setSelected(e.target.value)}
                    >
                      {Object.entries(names).map(([key, n]) => (
                        <option key={key} value={key}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Scenario
                    <select
                      value={fault}
                      onChange={(e) => setFault(e.target.value)}
                    >
                      {Object.entries(faults).map(([key, n]) => (
                        <option key={key} value={key}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Requests per mode
                    <input
                      type="number"
                      min="10"
                      max="500"
                      value={count}
                      onChange={(e) => setCount(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    Concurrent workers
                    <input
                      type="number"
                      min="1"
                      max="24"
                      value={concurrency}
                      onChange={(e) => setConcurrency(Number(e.target.value))}
                    />
                  </label>
                  <button
                    className="research-primary"
                    disabled={busy || runs.running || !live?.chaosEnabled}
                    onClick={() =>
                      setConfirm({
                        path: "/compare",
                        body: {
                          target: selected,
                          fault,
                          requests: count,
                          concurrency,
                        },
                        message:
                          "Start the four-mode load comparison? The local services will receive controlled fault traffic.",
                      })
                    }
                  >
                    <Play size={18} /> Run comparison
                  </button>
                  {runs.running && (
                    <button
                      className="research-secondary"
                      onClick={() => action("/cancel", {})}
                    >
                      Cancel run
                    </button>
                  )}
                </div>
                <p className="research-subtle">
                  {runs.progress || "Idle"} · Metrics are local testbed results.
                  Original GKE performance is a separate research experiment.
                </p>
                {runs.history?.length > 0 && (
                  <label className="research-history">
                    Saved experiment
                    <select
                      value={historyId}
                      disabled={runs.running}
                      onChange={(e) => setHistoryId(e.target.value)}
                    >
                      <option value="">Latest comparison</option>
                      {runs.history.map((run) => (
                        <option key={run.id} value={run.id}>
                          {names[run.target]} · {faults[run.fault]} ·{" "}
                          {new Date(run.recordedAt).toLocaleString()}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="research-results">
                <div className="research-panel">
                  <h2>Measured availability</h2>
                  <p>
                    {shownRun?.status || "No measurements yet"}{" "}
                    {shownRun?.fault && `· ${faults[shownRun.fault]}`}
                  </p>
                  {rows.length ? (
                    rows.map((r) => (
                      <div className="research-bar-row" key={r.mode}>
                        <div>
                          <span>{modes[r.mode]}</span>
                          <strong>{pretty(r.availabilityPercent)}%</strong>
                        </div>
                        <div className="research-bar">
                          <motion.i
                            initial={{ width: 0 }}
                            animate={{ width: r.availabilityPercent + "%" }}
                            style={{ background: colors[r.mode] }}
                          />
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="research-empty">
                      Run an experiment to populate comparison results.
                    </p>
                  )}
                </div>
                <div className="research-panel">
                  <h2>P99 response latency</h2>
                  <p>Milliseconds, including failed requests.</p>
                  {rows.map((r) => (
                    <div className="research-bar-row" key={r.mode}>
                      <div>
                        <span>{modes[r.mode]}</span>
                        <strong>{pretty(r.p99Millis)} ms</strong>
                      </div>
                      <div className="research-bar">
                        <motion.i
                          initial={{ width: 0 }}
                          animate={{
                            width: (100 * r.p99Millis) / maxP99 + "%",
                          }}
                          style={{ background: colors[r.mode] }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="research-panel">
                <h2>Experiment details</h2>
                <div className="research-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Mode</th>
                        <th>Requests</th>
                        <th>Fresh</th>
                        <th>Cached served</th>
                        <th>Fallback attempts</th>
                        <th>Failed</th>
                        <th>Mean ms</th>
                        <th>Req/s</th>
                        <th>First fresh recovery</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.mode}>
                          <td>{modes[r.mode]}</td>
                          <td>{r.requests}</td>
                          <td>{r.fresh}</td>
                          <td>{Math.max(0, r.available - r.fresh)}</td>
                          <td>{r.fallbackAttempts ?? r.fallback}</td>
                          <td>{r.failed}</td>
                          <td>{pretty(r.meanMillis)}</td>
                          <td>{pretty(r.throughput)}</td>
                          <td>
                            {r.recoveryMillis == null
                              ? "Not observed"
                              : pretty(r.recoveryMillis) + " ms"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="research-subtle">
                  Saved experiments: {runs.history?.length || 0}. Recovery
                  observation is bounded to 15 seconds between modes.
                </p>
              </div>
            </motion.div>
          )}
          {tab === "framework" && (
            <motion.div
              className="research-panel"
              key="framework"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h2>What makes AdaptiveFT unique</h2>
              <p>
                The paper coordinates four mechanisms so early degradation,
                timeouts, resource starvation and retry storms can be addressed
                together.
              </p>
              <div className="research-flow">
                {["CLOSED", "DEGRADED", "OPEN", "HALF_OPEN", "RECOVERING"].map(
                  (s, i) => (
                    <React.Fragment key={s}>
                      <StateTag state={s} />
                      {i < 4 && <ArrowRight size={19} />}
                    </React.Fragment>
                  ),
                )}
              </div>
              <div className="research-algorithm-grid">
                {[
                  [
                    "Five-state breaker",
                    "Uses a 100-call rolling window and dynamic error/latency thresholds. DEGRADED throttles admission before full interruption.",
                    Activity,
                  ],
                  [
                    "Predictive timeout",
                    "P95 EWMA (0.125), a safety multiplier and P99 anomaly score adjust per-service timeouts.",
                    Timer,
                  ],
                  [
                    "Hybrid bulkhead",
                    "Dedicated 120/80/60 thread pools for payment, order and authentication. Search, recommendation, analytics and notifications have bounded semaphore partitions.",
                    Layers,
                  ],
                  [
                    "Hierarchical retry",
                    "An immediate retry and exponential backoff with ±20% jitter, while OPEN aborts retries and routes to a fallback.",
                    GitBranch,
                  ],
                ].map(([title, description, Icon]) => (
                  <SpotlightCard
                    theme={theme}
                    spotlightColor="#9476ff"
                    className="research-algorithm"
                    key={title}
                  >
                    <Icon />
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </SpotlightCard>
                ))}
              </div>
              <p className="research-subtle">
                Local calibration bounds, probe windows and benchmark limits are
                documented in the repository README.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      <AnimatePresence>
        {confirm && (
          <motion.div
            className="research-confirm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="research-confirm"
              initial={{ scale: 0.9, y: 18 }}
              animate={{ scale: 1, y: 0 }}
            >
              <h2>Confirm experiment</h2>
              <p>{confirm.message}</p>
              <div>
                <button
                  className="research-secondary"
                  onClick={() => setConfirm(null)}
                >
                  Cancel
                </button>
                <button
                  className="research-primary"
                  onClick={() => action(confirm.path, confirm.body)}
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
