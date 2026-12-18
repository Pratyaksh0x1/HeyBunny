import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
  ShoppingBag,
  Heart,
  Package,
  ArrowRight,
} from "lucide-react";
import BorderGlow from "./reactbits/BorderGlow.jsx";
import Aurora from "./reactbits/Aurora.jsx";
import "./auth-card.css";

export default function AuthCard({
  mode,
  setMode,
  onSubmit,
  busy,
  theme,
  brand,
  adminMode = false,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const reduced = useReducedMotion();
  const register = !adminMode && mode === "register";
  return (
    <BorderGlow
      className="auth-card-frame"
      backgroundColor={theme === "dark" ? "#1c1d20" : "#ffffff"}
      glowColor={theme === "dark" ? "258 95 76" : "258 83 54"}
      colors={["#8665f4", "#b6a5ff", "#77b2f2"]}
      glowIntensity={theme === "dark" ? 1.1 : 1.35}
      edgeSensitivity={24}
      borderRadius={26}
      glowRadius={31}
      animated={!reduced}
      fillOpacity={0.3}
    >
      <div className="auth-card-layout">
        <div className="auth-visual">
          <Aurora
            className="auth-aurora"
            colorStops={["#7954e8", "#bbb0f9", "#537bd3"]}
            lightMode={false}
            speed={0.5}
            layers={2}
            height={0.63}
            opacity={0.9}
            paused={reduced}
            dpr={1}
          />
          <div className="auth-visual-content">
            <div className="auth-visual-brand">
              {brand}
              <span>HeyBunny</span>
            </div>
            <div className="auth-art" aria-hidden="true">
              <motion.img
                className="auth-art-main"
                src="/products/product-101.webp"
                alt=""
                animate={
                  reduced ? {} : { y: [-9, 10, -9], rotate: [-8, -3, -8] }
                }
                transition={{
                  duration: 5.3,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
              <motion.img
                className="auth-art-secondary"
                src="/products/product-123.webp"
                alt=""
                animate={reduced ? {} : { y: [7, -10, 7], rotate: [7, 12, 7] }}
                transition={{
                  duration: 6.6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            </div>
            <div className="auth-visual-copy">
              <h3>
                Your good finds,
                <br />
                all in one place.
              </h3>
              <div className="auth-benefits">
                <span>
                  <Heart size={16} /> Save favorites
                </span>
                <span>
                  <ShoppingBag size={16} /> Keep your bag synced
                </span>
                <span>
                  <Package size={16} /> Track your orders
                </span>
              </div>
            </div>
          </div>
        </div>
        <form className="auth-card-form" onSubmit={onSubmit}>
          {!adminMode && (
            <div
              className="auth-switch"
              role="group"
              aria-label="Account access"
            >
              <button
                type="button"
                onClick={() => setMode("signin")}
                className={!register ? "active" : ""}
              >
                {!register && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={{ type: "spring", stiffness: 350, damping: 31 }}
                  />
                )}
                <span>Sign in</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("register")}
                className={register ? "active" : ""}
              >
                {register && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={{ type: "spring", stiffness: 350, damping: 31 }}
                  />
                )}
                <span>Create account</span>
              </button>
            </div>
          )}
          <p className="auth-form-intro">
            {adminMode
              ? "Sign in with your administrator account to access live service monitoring and experiments."
              : register
                ? "Create your HeyBunny account to start saving and shopping."
                : "Sign in to pick up where you left off."}
          </p>
          <AnimatePresence initial={false}>
            {register && (
              <motion.label
                className="auth-field"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.27 }}
              >
                <span>Full name</span>
                <span className="auth-input">
                  <UserRound size={18} />
                  <input
                    name="name"
                    required
                    autoComplete="name"
                    placeholder="Your name"
                  />
                </span>
              </motion.label>
            )}
          </AnimatePresence>
          <label className="auth-field">
            <span>Email address</span>
            <span className="auth-input">
              <Mail size={18} />
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
              />
            </span>
          </label>
          <label className="auth-field">
            <span>Password</span>
            <span className="auth-input">
              <LockKeyhole size={18} />
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                minLength={8}
                required
                autoComplete={register ? "new-password" : "current-password"}
                placeholder={
                  register ? "At least 8 characters" : "Your password"
                }
              />
              <button
                type="button"
                className="auth-password"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
          <motion.button
            className="primary-button auth-submit"
            type="submit"
            disabled={busy}
            whileHover={reduced ? {} : { y: -2 }}
            whileTap={reduced ? {} : { scale: 0.98 }}
          >
            {busy
              ? "Please wait…"
              : adminMode
                ? "Sign in to research console"
                : register
                  ? "Create account"
                  : "Sign in"}
            <ArrowRight size={18} />
          </motion.button>
        </form>
      </div>
    </BorderGlow>
  );
}
