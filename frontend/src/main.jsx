import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  motion,
  AnimatePresence,
  useSpring,
  useTransform,
  useReducedMotion,
  useMotionValue,
} from "motion/react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Heart,
  Menu,
  Moon,
  Search,
  ShoppingBag,
  Sun,
  UserRound,
  X,
  Plus,
  Minus,
  Trash2,
  Package,
  Activity,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import "./styles.css";
import "./research.css";
import Aurora from "./components/reactbits/Aurora.jsx";
import ClickSpark from "./components/reactbits/ClickSpark.jsx";
import SpotlightCard from "./components/reactbits/SpotlightCard.jsx";
import { ExpandingSearchDock } from "./components/ExpandingSearchDock.jsx";
import AdminDashboard from "./components/AdminDashboard.jsx";
import ProductPage from "./components/ProductPage.jsx";
import AuthCard from "./components/AuthCard.jsx";
import PillNav from "./components/reactbits/PillNav.jsx";
import StudioHall from "./components/StudioHall.jsx";

const currency = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n || 0);
const categories = [
  ["All", "all"],
  ["Audio & accessories", "mobile-accessories"],
  ["Phones", "smartphones"],
  ["Computing", "laptops"],
  ["Tablets", "tablets"],
  ["Watches", "mens-watches"],
  ["Home", "home-decoration"],
  ["Bags", "womens-bags"],
  ["Fashion", "mens-shirts"],
  ["Fragrance", "fragrances"],
  ["Beauty", "beauty"],
  ["Sport", "sports-accessories"],
  ["Eyewear", "sunglasses"],
  ["Furniture", "furniture"],
];
const read = async (path, opts = {}) => {
  const response = await fetch("/api" + path, {
    ...opts,
    headers: { "Content-Type": "application/json", ...opts.headers },
  });
  const data = await response.json();
  if (!response.ok || data.available === false)
    throw new Error(
      data.message ||
        "That service is currently unavailable. Please try again.",
    );
  return data;
};
const rise = {
  initial: { opacity: 0, y: 22 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
};
const routeProduct = () => {
  const match = location.pathname.match(/^\/product\/([^/]+)\/?$/);
  if (!match) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return "";
  }
};
const productHref = (product) => `/product/${encodeURIComponent(product.id)}`;
const followProduct = (event, product, onDetails) => {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  onDetails(product);
};

function Odometer({ value, format = (x) => Math.round(x) }) {
  const spring = useSpring(value, { stiffness: 145, damping: 23 });
  const display = useTransform(spring, format);
  useEffect(() => {
    spring.set(value);
  }, [value, spring]);
  return <motion.span>{display}</motion.span>;
}
function BunnyMark() {
  return (
    <span aria-hidden="true" className="bunny-mark">
      <i />
      <i />
      <b />
    </span>
  );
}
function CursorHalo() {
  const x = useMotionValue(-100),
    y = useMotionValue(-100),
    reduced = useReducedMotion();
  const followX = useSpring(x, { stiffness: 160, damping: 22, mass: 0.35 }),
    followY = useSpring(y, { stiffness: 160, damping: 22, mass: 0.35 });
  useEffect(() => {
    if (reduced || !matchMedia("(pointer:fine)").matches) return;
    const move = (e) => {
      x.set(e.clientX - 16);
      y.set(e.clientY - 16);
    };
    const leave = () => {
      x.set(-100);
      y.set(-100);
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, [x, y, reduced]);
  return reduced ? null : (
    <motion.div
      aria-hidden="true"
      className="cursor-halo"
      style={{ x: followX, y: followY }}
    />
  );
}
function ProductCard({
  product,
  onAdd,
  wished,
  onWish,
  index,
  onDetails,
  theme = "light",
}) {
  return (
    <motion.article
      className="product-shell"
      layout
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.045, 0.3) }}
      whileHover={{ y: -6 }}
    >
      <SpotlightCard
        theme={theme}
        spotlightColor={theme === "dark" ? "#b6a5ff" : "#7651e8"}
        intensity={theme === "dark" ? 0.27 : 0.94}
        spotlightSize={300}
        borderGlow={theme === "dark" ? 0.75 : 1}
        className="product-card"
      >
        <div className="product-image">
          <button
            className={"icon-button wish " + (wished ? "wished" : "")}
            aria-label={wished ? "Remove from favorites" : "Add to favorites"}
            onClick={() => onWish(product.id)}
          >
            <Heart size={18} fill={wished ? "currentColor" : "none"} />
          </button>
          <a
            className="product-image-link"
            aria-label={"View " + product.title}
            href={productHref(product)}
            onClick={(e) => followProduct(e, product, onDetails)}
          >
            <img src={product.image} alt={product.title} loading="lazy" />
          </a>
        </div>
        <div className="product-info">
          <span className="product-category">
            {categories.find(([, v]) => v === product.category)?.[0] ||
              product.category}
          </span>
          <h3>
            <a
              className="product-title-button"
              href={productHref(product)}
              onClick={(e) => followProduct(e, product, onDetails)}
            >
              {product.title}
            </a>
          </h3>
          <p>{product.description}</p>
          <div className="product-bottom">
            <strong>{currency(product.price)}</strong>
            <button
              className="round-add"
              aria-label={"Add " + product.title + " to bag"}
              onClick={() => onAdd(product)}
            >
              <Plus size={19} />
            </button>
          </div>
        </div>
      </SpotlightCard>
    </motion.article>
  );
}
function Carousel({ products, onAdd, onDetails, theme }) {
  const featured = [
    products.find((p) => /airpods max/i.test(p.title)),
    products.find((p) => /iphone 13/i.test(p.title)),
    products.find((p) => p.category === "womens-bags"),
    products.find((p) => p.category === "home-decoration"),
    products.find((p) => p.category === "fragrances"),
  ].filter(Boolean);
  const slides = featured.length ? featured : products.slice(0, 4);
  const [slide, setSlide] = useState(0);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const [heroVisible, setHeroVisible] = useState(true);
  const heroRef = useRef(null);
  const p = slides[slide % Math.max(1, slides.length)];
  const rotating = pageVisible && heroVisible && slides.length > 1;
  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  useEffect(() => {
    if (!heroRef.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      ([entry]) => setHeroVisible(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(heroRef.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!rotating) return;
    const timer = setTimeout(
      () => setSlide((index) => (index + 1) % slides.length),
      4800,
    );
    return () => clearTimeout(timer);
  }, [rotating, slide, slides.length]);
  return (
    <section
      ref={heroRef}
      className="hero"
      aria-label="Featured products"
      aria-roledescription="carousel"
    >
      <div className="hero-copy">
        <motion.div {...rise} className="eyebrow">
          <span className="live-dot" /> THE GOOD STUFF, CURATED.
        </motion.div>
        <motion.h1 {...rise} transition={{ duration: 0.85, delay: 0.08 }}>
          Made for
          <br />
          more<span>.</span>
        </motion.h1>
        <motion.p {...rise} transition={{ duration: 0.8, delay: 0.17 }}>
          Explore thoughtful finds across tech, style, beauty and home.
        </motion.p>
        <motion.div {...rise} transition={{ duration: 0.7, delay: 0.26 }}>
          <a className="primary-button" href="#collection">
            Explore collection <ArrowRight size={17} />
          </a>
        </motion.div>
      </div>
      <div className="hero-visual">
        <div className="hero-aurora" aria-hidden="true">
          <Aurora
            colorStops={
              theme === "dark"
                ? ["#8468ff", "#49307d", "#c8adff"]
                : ["#b8a4ff", "#dbd1ff", "#a4d7ef"]
            }
            lightMode={theme === "light"}
            amplitude={1.15}
            blend={0.7}
            speed={0.65}
            height={0.55}
            layers={2}
            opacity={0.82}
            paused={true}
            dpr={1}
          />
        </div>
        <div className="orbit orbit-one" />
        <div className="orbit orbit-two" />
        <div className="hero-glow" />
        <AnimatePresence mode="wait">
          {p && (
            <motion.div
              key={p.id}
              className="featured"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
            >
              <a
                className="hero-product-link"
                aria-label={"View featured " + p.title}
                href={productHref(p)}
                onClick={(e) => followProduct(e, p, onDetails)}
              >
                <img draggable="false" src={p.image} alt={p.title} />
              </a>
              <div className="featured-caption">
                <span>IN THE SPOTLIGHT</span>
                <h2>
                  <a
                    className="product-title-button"
                    href={productHref(p)}
                    onClick={(e) => followProduct(e, p, onDetails)}
                  >
                    {p.title}
                  </a>
                </h2>
                <p>{currency(p.price)}</p>
                <button className="text-button" onClick={() => onAdd(p)}>
                  Add to bag <ArrowUpRight size={15} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
function CartLine({ line, product, onChange, onDelete }) {
  return (
    <motion.div
      layout
      className="cart-line-wrap"
      exit={{ height: 0, opacity: 0, margin: 0 }}
      transition={{ duration: 0.32 }}
    >
      <div className="swipe-delete">
        <Trash2 size={21} /> Delete
      </div>
      <motion.div
        className="cart-line"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragEnd={(_, info) => {
          if (info.offset.x < -90) onDelete(line.id);
        }}
      >
        <img src={product?.image} alt="" />
        <div className="line-details">
          <strong>{product?.title || line.id}</strong>
          <span>{currency(product?.price)}</span>
          <div className="quantity">
            <button
              aria-label="Decrease quantity"
              onClick={() =>
                line.quantity > 1 ? onChange(line.id, -1) : onDelete(line.id)
              }
            >
              <Minus size={14} />
            </button>
            <span>{line.quantity}</span>
            <button
              aria-label="Increase quantity"
              onClick={() => onChange(line.id, 1)}
              disabled={line.quantity >= 10}
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
        <button
          className="icon-button remove"
          aria-label="Remove item"
          onClick={() => onDelete(line.id)}
        >
          <X size={16} />
        </button>
      </motion.div>
    </motion.div>
  );
}
export default function App({ Showcase = Carousel, studio = false }) {
  const [theme, setTheme] = useState(
      () => localStorage.getItem("hb-theme") || "light",
    ),
    [products, setProducts] = useState([]),
    [allProducts, setAllProducts] = useState([]),
    [category, setCategory] = useState("all"),
    [query, setQuery] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [cart, setCart] = useState([]),
    [wishes, setWishes] = useState(() =>
      JSON.parse(localStorage.getItem("hb-wishes") || "[]"),
    ),
    [drawer, setDrawer] = useState(""),
    [toasts, setToasts] = useState([]),
    [user, setUser] = useState(null),
    [authMode, setAuthMode] = useState("signin"),
    [busy, setBusy] = useState(false),
    [orders, setOrders] = useState([]),
    [shipping, setShipping] = useState([]),
    [notifications, setNotifications] = useState([]),
    [detail, setDetail] = useState(null),
    [productId, setProductId] = useState(routeProduct),
    [detailLoading, setDetailLoading] = useState(false),
    [detailError, setDetailError] = useState(""),
    [recommendations, setRecommendations] = useState([]),
    [recommendationsLoading, setRecommendationsLoading] = useState(false),
    [recommendationsError, setRecommendationsError] = useState(""),
    [recommendationsCached, setRecommendationsCached] = useState(false),
    [reviews, setReviews] = useState([]),
    [reviewsError, setReviewsError] = useState(""),
    [themeChanging, setThemeChanging] = useState(false),
    [navActive, setNavActive] = useState(() =>
      routeProduct() || location.hash === "#collection"
        ? "/#collection"
        : location.hash === "#collections"
          ? "/#collections"
          : ["#studio", "#exhibition"].includes(location.hash)
            ? "/#exhibition"
            : "/#top",
    ),
    [avatarOpen, setAvatarOpen] = useState(false),
    [adminOpen, setAdminOpen] = useState(location.hash === "#admin"),
    [authChecked, setAuthChecked] = useState(
      () => !sessionStorage.getItem("hb-session"),
    );
  const account = useRef(sessionStorage.getItem("hb-session") || ""),
    cartRef = useRef([]),
    checkoutId = useRef(null),
    searchRef = useRef(null),
    cartSync = useRef(Promise.resolve());
  const exhibitScroll = useRef(null);
  useEffect(() => {
    if (!productId)
      document.title =
        navActive === "/#exhibition"
          ? "HeyBunny Exhibition"
          : studio
            ? "HeyBunny Studio"
            : "HeyBunny — A little more wonder";
  }, [navActive, productId, studio]);
  const reduced = useReducedMotion();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("hb-theme", theme);
  }, [theme]);
  useEffect(() => {
    if (!drawer && !(adminOpen && user?.role === "admin")) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawer, adminOpen, user?.role]);
  useEffect(() => {
    const change = () => {
      setAdminOpen(location.hash === "#admin");
      setProductId(routeProduct());
      setNavActive(
        routeProduct() || location.hash === "#collection"
          ? "/#collection"
          : location.hash === "#collections"
            ? "/#collections"
            : ["#studio", "#exhibition"].includes(location.hash)
              ? "/#exhibition"
              : "/#top",
      );
    };
    window.addEventListener("hashchange", change);
    window.addEventListener("popstate", change);
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("popstate", change);
    };
  }, []);
  const goStore = (anchor = "top", scrollTarget = null) => {
    if (location.pathname !== "/" || location.hash !== `#${anchor}`)
      history.pushState({}, "", `/#${anchor}`);
    setProductId("");
    setAdminOpen(false);
    setDrawer("");
    setNavActive(anchor === "studio" ? "/#exhibition" : `/#${anchor}`);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (scrollTarget !== null)
          window.scrollTo({ top: scrollTarget, behavior: "instant" });
        else if (
          anchor === "top" ||
          anchor === "exhibition" ||
          anchor === "studio"
        )
          window.scrollTo({ top: 0, behavior: "instant" });
        else
          document
            .getElementById(anchor)
            ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
      }),
    );
  };
  useEffect(() => {
    if (!productId) {
      document.title =
        navActive === "/#exhibition"
          ? "HeyBunny Exhibition"
          : studio
            ? "HeyBunny Studio"
            : "HeyBunny — A little more wonder";
      return;
    }
    const controller = new AbortController();
    let active = true;
    setDetailLoading(true);
    setDetailError("");
    setRecommendations([]);
    setRecommendationsLoading(true);
    setRecommendationsError("");
    setRecommendationsCached(false);
    setReviews([]);
    setReviewsError("");
    const id = encodeURIComponent(productId);
    const opts = { signal: controller.signal };
    read(`/products/${id}`, opts)
      .then((data) => {
        if (active) {
          setDetail(data.product);
          document.title = `${data.product.title} | HeyBunny`;
        }
      })
      .catch((e) => {
        if (active) setDetailError(e.message);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    read(`/recommendations?productId=${id}`, opts)
      .then((data) => {
        if (active) {
          setRecommendations(
            (data.products || []).filter((p) => p.id !== productId),
          );
          setRecommendationsCached(Boolean(data.fallback));
        }
      })
      .catch((e) => {
        if (active) setRecommendationsError(e.message);
      })
      .finally(() => {
        if (active) setRecommendationsLoading(false);
      });
    read(`/reviews?productId=${id}`, opts)
      .then((data) => {
        if (active) setReviews(data.records || []);
      })
      .catch((e) => {
        if (active) setReviewsError(e.message);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [productId]);
  const openAdmin = () => {
    if (location.pathname !== "/" || location.hash !== "#admin")
      history.pushState({}, "", "/#admin");
    setProductId("");
    setAdminOpen(true);
    setNavActive("/#admin");
    if (user?.role !== "admin") {
      setAuthMode("signin");
      setDrawer("auth");
    }
  };
  const closeDrawer = () => {
    setDrawer("");
    if (adminOpen && user?.role !== "admin") {
      history.replaceState({}, "", "/#top");
      setAdminOpen(false);
      setNavActive("/#top");
    }
  };
  useEffect(() => {
    if (adminOpen && authChecked && user?.role !== "admin") {
      setAuthMode("signin");
      setDrawer("auth");
    }
  }, [adminOpen, authChecked, user?.role]);
  const toast = (message, kind = "success") => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, message, kind }].slice(-4));
    setTimeout(
      () => setToasts((prev) => prev.filter((t) => t.id !== id)),
      4300,
    );
  };
  const jwt = async () => ({ "X-User-JWT": account.current });
  const loadCart = async () => {
    try {
      const data = await read("/cart", { headers: await jwt() });
      cartRef.current = data.items || [];
      setCart(cartRef.current);
    } catch (e) {
      toast(e.message, "error");
    }
  };
  useEffect(() => {
    let active = true;
    if (account.current)
      read("/auth/verify", {
        method: "POST",
        headers: { "X-User-JWT": account.current },
        body: "{}",
      })
        .then((data) => {
          if (active) {
            setUser(data.user);
            loadCart();
          }
        })
        .catch(() => {
          sessionStorage.removeItem("hb-session");
          account.current = "";
        })
        .finally(() => {
          if (active) setAuthChecked(true);
        });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      () => {
        setLoading(true);
        read("/products" + (query ? "?q=" + encodeURIComponent(query) : ""))
          .then((data) => {
            if (active) {
              setProducts(data.products || []);
              if (!query) setAllProducts(data.products || []);
              setError(
                data.fallback
                  ? "Showing the last available catalog while the service recovers."
                  : "",
              );
            }
          })
          .catch((e) => {
            if (active) setError(e.message);
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      },
      query ? 240 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);
  const toggleTheme = (e) => {
    if (themeChanging) return;
    const next = theme === "light" ? "dark" : "light";
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2,
      y = rect.top + rect.height / 2;
    document.documentElement.style.setProperty("--wipe-x", `${x}px`);
    document.documentElement.style.setProperty("--wipe-y", `${y}px`);
    const radius = Math.hypot(
      Math.max(x, innerWidth - x),
      Math.max(y, innerHeight - y),
    );
    document.documentElement.style.setProperty(
      "--wipe-radius",
      `${radius + 80}px`,
    );
    const apply = () => {
      flushSync(() => {
        document.documentElement.dataset.theme = next;
        setTheme(next);
      });
    };
    setThemeChanging(true);
    const finish = () => setThemeChanging(false);
    if (document.startViewTransition) {
      try {
        const transition = document.startViewTransition(apply);
        transition.finished.then(finish, () => {
          apply();
          finish();
        });
      } catch {
        apply();
        finish();
      }
    } else {
      const wipe = document.createElement("div");
      wipe.className = "fallback-theme-wipe";
      wipe.style.background = next === "dark" ? "#111214" : "#f5f5f7";
      document.body.append(wipe);
      const animation = wipe.animate(
        [
          { clipPath: `circle(0px at ${x}px ${y}px)` },
          {
            clipPath: `circle(${radius}px at ${x}px ${y}px)`,
          },
        ],
        {
          duration: 2100,
          easing: "cubic-bezier(.45,.12,.25,1)",
          fill: "forwards",
        },
      );
      animation.finished
        .then(() => {
          apply();
          return wipe.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 250,
            fill: "forwards",
          }).finished;
        })
        .then(() => {
          wipe.remove();
          finish();
        })
        .catch(() => {
          wipe.remove();
          apply();
          finish();
        });
    }
  };
  const saveCart = (next) => {
    cartRef.current = next;
    setCart(next);
    if (user) {
      cartSync.current = cartSync.current
        .catch(() => {})
        .then(async () => {
          await read("/cart", {
            method: "PUT",
            headers: await jwt(),
            body: JSON.stringify({ items: next }),
          });
        })
        .catch((e) => toast(e.message, "error"));
    }
  };
  const add = (product, quantity = 1) => {
    const line = cartRef.current.find((p) => p.id === product.id);
    if ((line?.quantity || 0) + quantity > 10) {
      toast("Maximum 10 per item", "error");
      return;
    }
    saveCart(
      line
        ? cartRef.current.map((p) =>
            p.id === product.id ? { ...p, quantity: p.quantity + quantity } : p,
          )
        : [...cartRef.current, { id: product.id, quantity }],
    );
    toast(product.title + " added to your bag");
  };
  const change = (id, delta) =>
    saveCart(
      cartRef.current.map((p) =>
        p.id === id
          ? { ...p, quantity: Math.max(1, Math.min(10, p.quantity + delta)) }
          : p,
      ),
    );
  const remove = (id) => {
    saveCart(cartRef.current.filter((p) => p.id !== id));
    toast("Item removed");
  };
  const wish = (id) =>
    setWishes((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      localStorage.setItem("hb-wishes", JSON.stringify(next));
      return next;
    });
  const authenticate = async (e) => {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);
    try {
      const result = await read(
        "/auth/" + (authMode === "register" ? "register" : "login"),
        { method: "POST", body: JSON.stringify(Object.fromEntries(form)) },
      );
      if (adminOpen && result.user.role !== "admin") {
        await read("/auth/logout", {
          method: "POST",
          headers: { "X-User-JWT": result.token },
          body: "{}",
        }).catch(() => {});
        toast(
          "Administrator credentials are required for the research console.",
          "error",
        );
        return;
      }
      account.current = result.token;
      sessionStorage.setItem("hb-session", result.token);
      setUser(result.user);
      if (result.user.role === "admin") {
        setDrawer("");
        location.hash = "admin";
        setAdminOpen(true);
        toast("Welcome to the research console");
        return;
      }
      if (cartRef.current.length) {
        await read("/cart", {
          method: "PUT",
          headers: await jwt(),
          body: JSON.stringify({ items: cartRef.current }),
        });
      } else await loadCart();
      toast(`Welcome, ${result.user.name || "friend"}`);
      setDrawer("");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };
  const signout = async () => {
    try {
      await read("/auth/logout", {
        method: "POST",
        headers: await jwt(),
        body: "{}",
      });
      sessionStorage.removeItem("hb-session");
      account.current = "";
      setUser(null);
      setAdminOpen(false);
      if (location.hash === "#admin") location.hash = "top";
      setCart([]);
      cartRef.current = [];
      setAvatarOpen(false);
      setDrawer("");
      toast("Signed out");
    } catch (e) {
      toast(e.message, "error");
    }
  };
  const openOrders = async () => {
    if (!user) {
      setDrawer("auth");
      return;
    }
    setDrawer("orders");
    try {
      const data = await read("/orders", { headers: await jwt() });
      setOrders(data.orders || []);
      const headers = await jwt();
      const [tracking, updates] = await Promise.allSettled([
        read("/shipping", { headers }),
        read("/notifications", { headers }),
      ]);
      if (tracking.status === "fulfilled")
        setShipping(tracking.value.records || []);
      if (updates.status === "fulfilled")
        setNotifications(updates.value.records || []);
    } catch (e) {
      toast(e.message, "error");
    }
  };
  const openDetails = (product, fromExhibition = false) => {
    if (fromExhibition) exhibitScroll.current = window.scrollY;
    else if (!productId) exhibitScroll.current = null;
    setDetail(product);
    setDrawer("");
    setNavActive("/#collection");
    if (productId !== product.id) {
      history.pushState({}, "", `/product/${encodeURIComponent(product.id)}`);
      setProductId(product.id);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const submitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      setDrawer("auth");
      return;
    }
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await read("/reviews", {
        method: "POST",
        headers: await jwt(),
        body: JSON.stringify({
          productId,
          rating: Number(form.get("rating")),
          text: form.get("text"),
        }),
      });
      const result = await read(
        "/reviews?productId=" + encodeURIComponent(productId),
      );
      if (routeProduct() === productId) {
        setReviews(result.records || []);
        setReviewsError("");
        e.target.reset();
      }
      toast("Review saved");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };
  const checkout = async () => {
    if (!user) {
      setDrawer("auth");
      return;
    }
    if (!cart.length) return;
    setBusy(true);
    try {
      await cartSync.current;
      checkoutId.current ||= crypto.randomUUID();
      const order = await read("/orders", {
        method: "POST",
        headers: await jwt(),
        body: JSON.stringify({ orderId: checkoutId.current }),
      });
      setOrders((prev) => [order, ...prev]);
      checkoutId.current = null;
      cartRef.current = [];
      setCart([]);
      setDrawer("confirmed");
      toast("Your demo order is confirmed");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };
  const count = cart.reduce((n, p) => n + p.quantity, 0),
    total = cart.reduce(
      (n, p) =>
        n + p.quantity * (allProducts.find((x) => x.id === p.id)?.price || 0),
      0,
    );
  const filtered = products.filter(
    (p) =>
      (category === "all" || p.category === category) &&
      (drawer !== "favorites" || wishes.includes(p.id)),
  );
  const exhibitionMode = navActive === "/#exhibition" && !studio && !productId;
  const selectedProduct =
    detail?.id === productId
      ? detail
      : allProducts.find((p) => p.id === productId);
  return (
    <ClickSpark
      className="site-spark"
      sparkColor={
        theme === "dark" ? ["#c7adff", "#ffffff"] : ["#7657e5", "#bfa9ff"]
      }
      sparkCount={9}
      sparkSize={10}
      sparkRadius={24}
      duration={450}
      glow={0.2}
      disabled={studio || reduced}
    >
      <CursorHalo />
      <header
        className={`site-header ${exhibitionMode ? "exhibition-header" : ""}`}
      >
        <div className="nav-inner">
          <a
            className="brand"
            href="/#top"
            aria-label="HeyBunny home"
            onClick={(e) => {
              e.preventDefault();
              goStore("top");
            }}
          >
            <BunnyMark />
            HeyBunny
            {exhibitionMode && (
              <small className="exhibition-wordmark">EXHIBITION</small>
            )}
          </a>
          <div className="hb-nav">
            {!exhibitionMode &&
              (studio ? (
                <nav className="studio-nav" aria-label="Shop navigation">
                  {[
                    ["Studio", "top"],
                    ["Shop", "collection"],
                    ["Collections", "collections"],
                  ].map(([label, anchor]) => (
                    <a
                      key={anchor}
                      href={`/#${anchor}`}
                      aria-current={
                        navActive === `/#${anchor}` ? "page" : undefined
                      }
                      onClick={(event) => {
                        if (
                          event.metaKey ||
                          event.ctrlKey ||
                          event.shiftKey ||
                          event.altKey
                        )
                          return;
                        event.preventDefault();
                        if (anchor !== "collections") {
                          setCategory("all");
                          setQuery("");
                        }
                        goStore(anchor);
                      }}
                    >
                      {label}
                    </a>
                  ))}
                </nav>
              ) : (
                <PillNav
                  theme={theme}
                  size="md"
                  surface="glass"
                  layout="joined"
                  hoverEffect="glide"
                  indicator="pill"
                  highlightColor={theme === "dark" ? "#9d83ff" : "#7459e8"}
                  highlightTextColor="#ffffff"
                  activeHref={navActive}
                  items={[
                    { label: "Discover", href: "/#top" },
                    { label: "Shop", href: "/#collection" },
                    { label: "Collections", href: "/#collections" },
                    ...(user?.role === "admin"
                      ? [{ label: "Research console", href: "/#admin" }]
                      : []),
                  ]}
                  onItemClick={(item, index, event) => {
                    event.preventDefault();
                    if (item.href === "/#admin") {
                      openAdmin();
                      return;
                    }
                    if (item.href !== "/#collections") {
                      setCategory("all");
                      setQuery("");
                    }
                    goStore(item.href.split("#")[1]);
                  }}
                  ariaLabel="Shop navigation"
                />
              ))}
            {!studio && (
              <nav className="view-switch" aria-label="Store experience">
                <button
                  aria-pressed={!exhibitionMode}
                  onClick={() => {
                    if (exhibitionMode) goStore("top");
                  }}
                >
                  Normal
                </button>
                <button
                  aria-pressed={exhibitionMode}
                  onClick={() => {
                    if (!exhibitionMode) {
                      setQuery("");
                      goStore("exhibition");
                    }
                  }}
                >
                  Exhibition
                </button>
              </nav>
            )}
          </div>
          {!exhibitionMode && (
            <div className="nav-actions">
              <ExpandingSearchDock
                onSearch={(value) => {
                  setCategory("all");
                  setQuery(value);
                  goStore("collection");
                }}
              />
              <button
                className="icon-button theme-toggle"
                aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
                onClick={toggleTheme}
                disabled={themeChanging}
              >
                {theme === "light" ? <Moon size={19} /> : <Sun size={20} />}
              </button>
              <div className="avatar-anchor">
                <button
                  className="icon-button avatar-button"
                  aria-label="Account"
                  aria-expanded={avatarOpen}
                  onClick={() => {
                    if (!user) setDrawer("auth");
                    else setAvatarOpen(!avatarOpen);
                  }}
                >
                  {user ? (
                    <span>
                      {(user.name || user.email).slice(0, 1).toUpperCase()}
                    </span>
                  ) : (
                    <UserRound size={19} />
                  )}
                </button>
                <AnimatePresence>
                  {avatarOpen && (
                    <motion.div
                      className="avatar-fan"
                      initial={{ opacity: 0, scale: 0.7, y: -8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <strong>{user?.name || "My account"}</strong>
                      {[
                        ["Orders", Package, openOrders],
                        ["Favorites", Heart, () => setDrawer("favorites")],
                        ...(user?.role === "admin"
                          ? [["Research console", Activity, openAdmin]]
                          : []),
                        ["Sign out", LogOut, signout],
                      ].map(([label, Icon, action], i) => (
                        <motion.button
                          key={label}
                          initial={{ x: 0, y: -12, opacity: 0, rotate: -18 }}
                          animate={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
                          transition={{ delay: i * 0.075, type: "spring" }}
                          onClick={() => {
                            setAvatarOpen(false);
                            action();
                          }}
                        >
                          <Icon size={17} />
                          {label}
                        </motion.button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              {!user && (
                <button
                  className="signup-nav"
                  onClick={() => {
                    setAuthMode("register");
                    setDrawer("auth");
                  }}
                >
                  Sign up
                </button>
              )}
              <button
                className="icon-button bag-button"
                aria-label={`Shopping bag, ${count} items`}
                onClick={() => setDrawer("cart")}
              >
                <ShoppingBag size={20} />
                {count > 0 && (
                  <span>
                    <Odometer value={count} />
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      </header>
      <main
        id="top"
        className={navActive === "/#exhibition" ? "hall-main" : undefined}
      >
        {productId ? (
          <ProductPage
            key={productId}
            product={selectedProduct}
            loading={detailLoading}
            error={detailError}
            categoryLabel={
              categories.find(
                ([, value]) => value === selectedProduct?.category,
              )?.[0] || "Collection"
            }
            recommendations={recommendations}
            recommendationsLoading={recommendationsLoading}
            recommendationsError={recommendationsError}
            recommendationsCached={recommendationsCached}
            reviews={reviews}
            reviewsError={reviewsError}
            theme={theme}
            currency={currency}
            wished={wishes.includes(productId)}
            onWish={wish}
            onAdd={add}
            onBag={() => setDrawer("cart")}
            backLabel={exhibitScroll.current !== null ? "Exhibition" : "Shop"}
            onBack={() =>
              exhibitScroll.current === null
                ? goStore("collection")
                : goStore(studio ? "top" : "exhibition", exhibitScroll.current)
            }
            onSubmitReview={submitReview}
            user={user}
            busy={busy}
            renderCard={(p, i) => (
              <ProductCard
                key={p.id}
                product={p}
                index={i}
                onAdd={add}
                wished={wishes.includes(p.id)}
                onWish={wish}
                onDetails={openDetails}
                theme={theme}
              />
            )}
          />
        ) : navActive === "/#exhibition" && !studio ? (
          <StudioHall
            products={allProducts}
            loading={loading}
            onDetails={(product) => openDetails(product, true)}
            onExit={() => goStore("top")}
            onRetry={() => location.reload()}
          />
        ) : (
          <>
            {!studio && (
              <div className="store-caption">
                <span>THE HEYBUNNY STORE</span>
                <span>GOOD DESIGN. EVERY DAY.</span>
              </div>
            )}
            {(!studio || navActive === "/#top") && (
              <Showcase
                products={allProducts}
                onAdd={add}
                onDetails={
                  studio ? (product) => openDetails(product, true) : openDetails
                }
                theme={theme}
              />
            )}
            {!studio && (
              <div className="value-strip">
                <span>
                  <Package size={18} /> Carefully curated
                </span>
                <span>
                  <ShieldCheck size={18} /> Secure account
                </span>
                <span>
                  <Activity size={18} /> Powered by AdaptiveFT
                </span>
              </div>
            )}
            {(!studio || navActive !== "/#top") && (
              <>
                <section id="collections" className="browse-collections">
                  <div className="section-title">
                    <div>
                      <p className="eyebrow">SHOP BY CATEGORY</p>
                      <h2>
                        Discover a little of everything<span>.</span>
                      </h2>
                    </div>
                    <a
                      href="#collection"
                      className="text-button"
                      onClick={() => setCategory("all")}
                    >
                      View everything <ArrowUpRight size={17} />
                    </a>
                  </div>
                  <div className="collection-tiles">
                    {[
                      ["Tech", "mobile-accessories"],
                      ["Fashion", "mens-shirts"],
                      ["Beauty", "beauty"],
                      ["Home", "home-decoration"],
                      ["Accessories", "womens-bags"],
                      ["Sport", "sports-accessories"],
                    ].map(([label, key], i) => {
                      const item = allProducts.find((p) => p.category === key);
                      return (
                        <motion.button
                          key={key}
                          className="collection-tile"
                          initial={{ opacity: 0, y: 20 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true }}
                          transition={{ delay: i * 0.075, duration: 0.6 }}
                          whileHover={{ y: -8 }}
                          onClick={() => {
                            setQuery("");
                            setCategory(key);
                            document
                              .getElementById("collection")
                              .scrollIntoView({ behavior: "smooth" });
                          }}
                        >
                          {item && (
                            <img src={item.image} alt="" loading="lazy" />
                          )}
                          <span>
                            {label}
                            <ArrowUpRight size={18} />
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </section>
                <section id="collection" className="collection">
                  <div className="section-title">
                    <div>
                      <p className="eyebrow">DISCOVER SOMETHING GOOD</p>
                      <h2>
                        Find your next favorite<span>.</span>
                      </h2>
                    </div>
                    <span className="result-count">
                      <Odometer value={filtered.length} /> products
                    </span>
                  </div>
                  <div className="filters">
                    <div className="chips">
                      {categories.map(([name, value]) => (
                        <button
                          key={value}
                          className={category === value ? "selected" : ""}
                          onClick={() => setCategory(value)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                    <label className="search-input">
                      <Search size={18} />
                      <input
                        ref={searchRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search collection"
                        aria-label="Search collection"
                      />
                      {query && (
                        <button
                          className="icon-button"
                          onClick={() => setQuery("")}
                          aria-label="Clear search"
                        >
                          <X size={16} />
                        </button>
                      )}
                    </label>
                  </div>
                  {error && (
                    <div className="notice" role="status">
                      {error}{" "}
                      <button onClick={() => location.reload()}>
                        Try again
                      </button>
                    </div>
                  )}
                  {loading && !products.length ? (
                    <div className="skeleton-grid">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="skeleton" />
                      ))}
                    </div>
                  ) : (
                    <div className="product-grid">
                      <AnimatePresence mode="popLayout">
                        {filtered.map((p, i) => (
                          <ProductCard
                            key={p.id}
                            product={p}
                            index={i}
                            onAdd={add}
                            wished={wishes.includes(p.id)}
                            onWish={wish}
                            onDetails={openDetails}
                            theme={theme}
                          />
                        ))}
                      </AnimatePresence>
                      {!filtered.length && !error && (
                        <div className="empty">
                          No matching products. Try another search.
                        </div>
                      )}
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        )}
        {navActive !== "/#exhibition" && (
          <footer>
            <a
              className="brand"
              href="/#top"
              onClick={(e) => {
                e.preventDefault();
                goStore("top");
              }}
            >
              <BunnyMark />
              HeyBunny
            </a>
            <p>Powered by AdaptiveFT</p>
            <button className="text-button" onClick={openAdmin}>
              {user?.role === "admin" ? "Research console" : "Admin sign in"}{" "}
              <ArrowUpRight size={16} />
            </button>
          </footer>
        )}
      </main>
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div
              className="scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeDrawer}
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              className={
                "drawer " + (drawer === "auth" ? "auth-popup premium-auth" : "")
              }
              initial={
                drawer === "auth"
                  ? { opacity: 0, scale: 0.9, y: 25 }
                  : { x: "100%" }
              }
              animate={
                drawer === "auth" ? { opacity: 1, scale: 1, y: 0 } : { x: 0 }
              }
              exit={
                drawer === "auth"
                  ? { opacity: 0, scale: 0.92, y: 15 }
                  : { x: "100%" }
              }
              transition={{ type: "spring", stiffness: 290, damping: 31 }}
            >
              <div className="drawer-head">
                <h2>
                  {
                    {
                      cart: "Your bag",
                      auth:
                        adminOpen && user?.role !== "admin"
                          ? "Research console sign in"
                          : authMode === "signin"
                            ? "Welcome back"
                            : "Make it yours",
                      orders: "Your orders",
                      favorites: "Your favorites",
                      confirmed: "Order confirmed",
                    }[drawer]
                  }
                </h2>
                <button
                  className="icon-button"
                  aria-label="Close panel"
                  onClick={closeDrawer}
                >
                  <X size={23} />
                </button>
              </div>
              {drawer === "cart" && (
                <>
                  <div className="drawer-body">
                    <p className="muted">
                      {count} {count === 1 ? "item" : "items"} in your bag
                    </p>
                    <AnimatePresence>
                      {cart.map((line) => (
                        <CartLine
                          key={line.id}
                          line={line}
                          product={allProducts.find((p) => p.id === line.id)}
                          onChange={change}
                          onDelete={remove}
                        />
                      ))}
                    </AnimatePresence>
                    {!cart.length && (
                      <div className="empty">
                        <ShoppingBag size={35} />
                        <p>Your bag is waiting for something good.</p>
                        <button
                          className="primary-button"
                          onClick={() => setDrawer("")}
                        >
                          Explore collection
                        </button>
                      </div>
                    )}
                  </div>
                  {cart.length > 0 && (
                    <div className="drawer-bottom">
                      <div className="total">
                        <span>Subtotal</span>
                        <strong>
                          <Odometer value={total} format={currency} />
                        </strong>
                      </div>
                      <p className="muted">
                        Demo checkout. No real payment is processed.
                      </p>
                      <button
                        className="primary-button full"
                        onClick={checkout}
                        disabled={busy}
                      >
                        {busy ? "Processing…" : "Checkout"}{" "}
                        <ArrowRight size={18} />
                      </button>
                    </div>
                  )}
                </>
              )}
              {drawer === "auth" && (
                <AuthCard
                  mode={authMode}
                  setMode={setAuthMode}
                  onSubmit={authenticate}
                  busy={busy}
                  theme={theme}
                  brand={<BunnyMark />}
                  adminMode={adminOpen && user?.role !== "admin"}
                />
              )}
              {drawer === "orders" && (
                <div className="drawer-body">
                  {orders.length ? (
                    orders.map((order) => (
                      <div className="metric-card" key={order.id}>
                        <div>
                          <strong>Order {order.id?.slice(0, 8)}</strong>
                          <span className="status closed">{order.status}</span>
                        </div>
                        <p>{currency(order.total)} · Simulated payment</p>
                        <p className="muted">
                          Shipping:{" "}
                          {shipping.find((s) => s.orderId === order.id)
                            ?.shippingStatus || "Awaiting update"}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="empty">No orders yet.</p>
                  )}
                  {notifications.length > 0 && (
                    <>
                      <h3>Order updates</h3>
                      {notifications.map((n) => (
                        <div key={n.id} className="metric-card">
                          {n.message || "Order update received"}
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
              {drawer === "favorites" && (
                <div className="drawer-body">
                  {allProducts
                    .filter((p) => wishes.includes(p.id))
                    .map((p, i) => (
                      <ProductCard
                        key={p.id}
                        product={p}
                        index={i}
                        wished
                        onAdd={add}
                        onWish={wish}
                        onDetails={openDetails}
                        theme={theme}
                      />
                    ))}
                  {!wishes.length && (
                    <p className="empty">
                      Save a few favorites to see them here.
                    </p>
                  )}
                </div>
              )}
              {drawer === "confirmed" && (
                <div className="confirmation drawer-body">
                  <motion.div
                    initial={{ y: -90, scale: 0.5, opacity: 0 }}
                    animate={{ y: 0, scale: 1, opacity: 1 }}
                    transition={{ type: "spring", bounce: 0.5, duration: 0.72 }}
                    className="confirmation-check"
                  >
                    <Check size={50} />
                  </motion.div>
                  <h2>You're all set.</h2>
                  <p>
                    Your demo order has been placed. No payment was charged.
                  </p>
                  <button className="primary-button" onClick={openOrders}>
                    View order <ArrowRight size={17} />
                  </button>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <div className="toast-stack" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t, i) => (
            <motion.div
              key={t.id}
              layout
              className={"toast " + t.kind}
              initial={{ opacity: 0, y: 28, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94 }}
              transition={{ duration: 0.27, delay: i * 0.025 }}
            >
              <motion.span
                className="toast-icon"
                initial={{ y: -24, scale: 0.5 }}
                animate={{ y: 0, scale: 1 }}
                transition={{ type: "spring", bounce: 0.55 }}
              >
                {t.kind === "error" ? <X size={17} /> : <Check size={17} />}
              </motion.span>
              {t.message}
              <button
                className="icon-button"
                aria-label="Dismiss notification"
                onClick={() =>
                  setToasts((prev) => prev.filter((x) => x.id !== t.id))
                }
              >
                <X size={15} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {adminOpen && user?.role === "admin" && (
          <AdminDashboard
            token={account.current}
            user={user}
            theme={theme}
            onClose={() => {
              location.hash = "top";
              setAdminOpen(false);
            }}
          />
        )}
      </AnimatePresence>
    </ClickSpark>
  );
}
