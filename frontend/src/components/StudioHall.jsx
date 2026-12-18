import React, {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Box,
  ArrowDown,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import "./studio-hall.css";
import ExhibitSearch from "./ExhibitSearch.jsx";
import { stationProgress, currentStation, FAREWELL } from "./hall-layout.js";

const CircularHall = lazy(() => import("./CircularHall.jsx"));
const INTRO_DISTANCE = 1500;
const END_HOLD = 520;
const clamp = (value) => Math.max(0, Math.min(1, value));
const segment = (value, start, end) => clamp((value - start) / (end - start));
const ease = (value) => value * value * (3 - 2 * value);
const format = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function StudioHall({
  products,
  onDetails,
  onExit,
  onRetry,
  loading,
}) {
  const items = useMemo(() => [...products], [products]);
  const route = useRef(null),
    sticky = useRef(null);
  const [progress, setProgress] = useState(0),
    [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false),
    [quality, setQuality] = useState(false);
  const [focusItem, setFocusItem] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [introProgress, setIntroProgress] = useState(0);
  const [hoverPreview, setHoverPreview] = useState(null);
  const travel = Math.max(1, items.length) * 300;
  const invitation = introProgress < 1;
  const curtain = ease(segment(introProgress, 0.06, 0.33));
  const envelope = ease(segment(introProgress, 0.21, 0.39));
  const flap = ease(segment(introProgress, 0.39, 0.56));
  const letter = ease(segment(introProgress, 0.52, 0.76));
  const exit = ease(segment(introProgress, 0.83, 1));
  const leaveStudio = onExit;
  useEffect(() => {
    if (!focusItem) return;
    const cancel = (e) => {
      if (e.key === "Escape") setFocusItem(null);
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, [focusItem]);
  const active = currentStation(progress, items.length);
  const product = focusItem || items[active];
  useEffect(() => {
    let frame = 0;
    function calculate() {
      frame = 0;
      if (!route.current || !sticky.current) return;
      const top = parseFloat(getComputedStyle(sticky.current).top) || 0;
      const raw = Math.max(0, top - route.current.getBoundingClientRect().top);
      setIntroProgress(clamp(raw / INTRO_DISTANCE));
      setProgress(clamp((raw - INTRO_DISTANCE) / travel) * FAREWELL);
      setHoverPreview(null);
    }
    function update() {
      if (!frame) frame = requestAnimationFrame(calculate);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      cancelAnimationFrame(frame);
    };
  }, [travel]);
  function walk(value) {
    if (focusItem || !route.current || !sticky.current) return;
    const top = parseFloat(getComputedStyle(sticky.current).top) || 0;
    const start =
      route.current.getBoundingClientRect().top + window.scrollY - top;
    window.scrollTo({
      top: start + INTRO_DISTANCE + clamp(value / FAREWELL) * travel,
      behavior: "smooth",
    });
  }
  if (!items.length)
    return (
      <section className="hall-empty">
        <Box size={42} />
        <h1>HeyBunny Exhibition</h1>
        <p>
          {loading
            ? "Preparing the showroom…"
            : "The product catalog is currently unavailable."}
        </p>
        {!loading && (
          <button className="primary-button" onClick={onRetry}>
            Try again
          </button>
        )}
        <button className="text-button" onClick={leaveStudio}>
          <ArrowLeft size={18} /> Back to store
        </button>
      </section>
    );
  if (failed)
    return (
      <section className="hall-list">
        <div className="hall-list-heading">
          <div>
            <h1>Exhibition collection.</h1>
            <p>
              Your device could not render the 3D scene. Explore the collection
              below.
            </p>
          </div>
          <ExhibitSearch
            items={items}
            onSelect={onDetails}
            currency={(value) => format.format(value)}
          />
        </div>
        <div className="hall-list-grid">
          {items.map((p) => (
            <button key={p.id} onClick={() => onDetails(p)}>
              <img src={p.image} alt={p.title} />
              <strong>{p.title}</strong>
              <span>{format.format(p.price)}</span>
            </button>
          ))}
        </div>
        <button className="text-button" onClick={leaveStudio}>
          <ArrowLeft size={18} /> Back to store
        </button>
      </section>
    );
  return (
    <section
      id="exhibition"
      ref={route}
      className="hall-route"
      style={{ "--hall-travel": INTRO_DISTANCE + travel + END_HOLD + "px" }}
    >
      <div
        className="hall-sticky"
        data-panel={panelOpen ? "open" : "closed"}
        ref={sticky}
      >
        <div className="hall-view" inert={invitation}>
          <Suspense
            fallback={
              <div className="hall-loading">Preparing the 3D showroom…</div>
            }
          >
            <CircularHall
              items={items}
              progress={progress}
              quality={quality}
              focusItem={focusItem}
              onHover={setHoverPreview}
              onOpen={(item) => {
                setHoverPreview(null);
                setFocusItem(item);
              }}
              onPresented={onDetails}
              onReady={() => setReady(true)}
              onError={() => {
                setFocusItem(null);
                setFailed(true);
              }}
            />
          </Suspense>
          {!ready && <div className="hall-loading">Lighting the gallery…</div>}
          <div className="hall-top">
            <div className="hall-quality">
              <button
                aria-pressed={quality}
                onClick={() => setQuality((v) => !v)}
              >
                {quality ? "4K · On" : "4K"}
              </button>
              <button
                onClick={() => setPanelOpen((v) => !v)}
                aria-pressed={panelOpen}
                aria-label={
                  panelOpen ? "Hide exhibit panel" : "Show exhibit panel"
                }
                title={panelOpen ? "Hide exhibit panel" : "Show exhibit panel"}
              >
                <Box size={17} />
              </button>
              <ExhibitSearch
                items={items}
                disabled={!!focusItem}
                currency={(value) => format.format(value)}
                onSelect={(item) => {
                  setHoverPreview(null);
                  walk(
                    stationProgress(
                      items.findIndex((product) => product.id === item.id),
                      items.length,
                    ),
                  );
                }}
              />
            </div>
          </div>
          <AnimatePresence>
            {hoverPreview && !focusItem && !invitation && (
              <motion.div
                key="hover-preview"
                className="hall-hover-preview"
                style={{
                  "--hover-x": hoverPreview.x + "px",
                  "--hover-y": hoverPreview.y + "px",
                }}
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 4 }}
                transition={{ duration: 0.18 }}
              >
                <img src={hoverPreview.item.image} alt="" />
                <div>
                  <strong>{hoverPreview.item.title}</strong>
                  <span>{format.format(hoverPreview.item.price)}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {focusItem && (
              <motion.div
                role="status"
                className="hall-focus-caption"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <div>
                  <span>EXHIBIT</span>
                  <strong>{focusItem.title}</strong>
                </div>
                <button
                  aria-label="Cancel product preview"
                  onClick={() => setFocusItem(null)}
                >
                  ESC
                </button>
                <i />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {panelOpen && (
          <aside
            className="hall-panel"
            inert={invitation}
            aria-label="Showroom product navigation"
          >
            <div className="hall-panel-heading">
              <div className="hall-panel-mark">
                <Box size={19} />
              </div>
              <div>
                <strong>Exhibition</strong>
                <span>THE COLLECTION</span>
              </div>
            </div>
            <div className="hall-location">
              <span>EXHIBIT</span>
              <strong>
                {String(active + 1).padStart(2, "0")}{" "}
                <small>/ {String(items.length).padStart(2, "0")}</small>
              </strong>
              <div>
                <button
                  onClick={() =>
                    walk(stationProgress(Math.max(0, active - 1), items.length))
                  }
                  disabled={!!focusItem || active === 0}
                  aria-label="Previous exhibit"
                >
                  <ArrowLeft size={17} />
                </button>
                <button
                  onClick={() =>
                    walk(
                      stationProgress(
                        Math.min(items.length - 1, active + 1),
                        items.length,
                      ),
                    )
                  }
                  disabled={!!focusItem || active === items.length - 1}
                  aria-label="Next exhibit"
                >
                  <ArrowRight size={17} />
                </button>
              </div>
            </div>
            <AnimatePresence mode="wait">
              {product && (
                <motion.div
                  className="hall-selected"
                  key={product.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.2 }}
                >
                  <button
                    onClick={() => setFocusItem(product)}
                    disabled={!!focusItem}
                    className="hall-selected-image"
                  >
                    <img src={product.image} alt={product.title} />
                  </button>
                  <h2>{product.title}</h2>
                  <p>{format.format(product.price)}</p>
                  <button
                    className="hall-open"
                    onClick={() => setFocusItem(product)}
                    disabled={!!focusItem}
                  >
                    {focusItem ? "Presenting product…" : "View product"}{" "}
                    <ArrowUpRight size={17} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="hall-stops" aria-label="Exhibits">
              {items.map((item, i) => (
                <button
                  key={item.id}
                  aria-current={i === active ? "step" : undefined}
                  onClick={() => walk(stationProgress(i, items.length))}
                >
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <img src={item.image} alt="" />
                  <span>{item.title}</span>
                </button>
              ))}
              <button onClick={() => walk(FAREWELL)}>
                <span>↳</span>
                <span></span>
                <span>Farewell painting</span>
              </button>
            </div>
          </aside>
        )}
        {invitation && (
          <div
            className="studio-invitation"
            aria-label="Exhibition invitation"
            style={{
              "--curtain": curtain,
              "--envelope": envelope,
              "--flap": flap,
              "--letter": letter,
              "--exit": exit,
            }}
          >
            <div
              className="studio-curtain studio-curtain-left"
              aria-hidden="true"
            />
            <div
              className="studio-curtain studio-curtain-right"
              aria-hidden="true"
            />
            <div className="studio-invitation-stage">
              <div className="studio-envelope">
                <div className="studio-envelope-back" aria-hidden="true" />
                <div className="studio-envelope-pocket">
                  <div className="studio-letter">
                    <span className="studio-letter-eyebrow">
                      YOU ARE INVITED
                    </span>
                    <div className="studio-letter-monogram">
                      H
                    </div>
                    <p>Welcome to</p>
                    <h1>
                      HeyBunny
                      <br />
                      Exhibition
                    </h1>
                    <span className="studio-letter-rule" />
                  </div>
                </div>
                <div className="studio-envelope-front" aria-hidden="true" />
                <div
                  className="studio-envelope-flap"
                  aria-hidden="true"
                  style={{ zIndex: flap > 0.5 ? 1 : 4 }}
                >
                  <span>H</span>
                </div>
              </div>
            </div>
            <div className="studio-scroll-cue">
              <ArrowDown size={15} />
              {introProgress < 0.75 ? "Scroll to reveal" : "Scroll to enter"}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
