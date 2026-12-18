import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  CheckCircle2,
  Package,
} from "lucide-react";
import SpotlightCard from "./reactbits/SpotlightCard.jsx";
import "./product-page.css";

export default function ProductPage({
  product,
  loading,
  error,
  categoryLabel,
  recommendations,
  recommendationsLoading,
  recommendationsError,
  recommendationsCached,
  reviews,
  reviewsError,
  theme,
  currency,
  wished,
  onWish,
  onAdd,
  onBag,
  onBack,
  backLabel = "Shop",
  onSubmitReview,
  user,
  busy,
  renderCard,
}) {
  const [quantity, setQuantity] = useState(1);
  const [visualIndex, setVisualIndex] = useState(0);
  const reduced = useReducedMotion();
  if (!product)
    return (
      <div className="pdp-main">
        <button className="pdp-back" onClick={onBack}>
          <ArrowLeft size={17} /> Back to shop
        </button>
        <div className="pdp-empty">
          <h1>{loading ? "Loading your find…" : "Product unavailable"}</h1>
          <p>{error || "We're fetching the latest product information."}</p>
          {!loading && (
            <button className="primary-button" onClick={onBack}>
              Explore the collection
            </button>
          )}
        </div>
      </div>
    );
  const gallery = product.gallery?.length ? product.gallery : [product.image];
  const activeIndex = Math.min(visualIndex, gallery.length - 1);
  return (
    <motion.div
      className="pdp-main"
      initial={reduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="pdp-breadcrumb">
        <button onClick={onBack}>
          <ArrowLeft size={16} /> {backLabel}
        </button>
        <ChevronRight size={15} />
        <span>{categoryLabel}</span>
        <ChevronRight size={15} />
        <span className="pdp-crumb-current">{product.title}</span>
      </div>
      <div className="pdp-grid">
        <div className="pdp-media">
          <SpotlightCard
            theme={theme}
            spotlightColor={theme === "dark" ? "#9e86ff" : "#7651e8"}
            spotlightSize={480}
            intensity={theme === "dark" ? 0.28 : 0.94}
            borderGlow={theme === "dark" ? 0.65 : 1}
            className="pdp-visual"
          >
            <div className="pdp-orbit" aria-hidden="true" />
            <div className="pdp-orbit second" aria-hidden="true" />
            <AnimatePresence mode="wait">
              <motion.img
                key={gallery[activeIndex]}
                src={gallery[activeIndex]}
                alt={`${product.title}, view ${activeIndex + 1}`}
                initial={reduced ? false : { opacity: 0, scale: 0.92, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                whileHover={reduced ? {} : { scale: 1.07 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                exit={reduced ? {} : { opacity: 0, scale: 0.97 }}
              />
            </AnimatePresence>
            <button
              className={"pdp-wishlist " + (wished ? "wished" : "")}
              aria-label={wished ? "Remove from favorites" : "Add to favorites"}
              onClick={() => onWish(product.id)}
            >
              <Heart size={23} fill={wished ? "currentColor" : "none"} />
            </button>
            <span className="pdp-image-caption">
              PRODUCT GALLERY&nbsp; / &nbsp;
              {String(activeIndex + 1).padStart(2, "0")}
            </span>
          </SpotlightCard>
          {gallery.length > 1 && (
            <div className="pdp-thumbnails" aria-label="Product gallery">
              {gallery.map((image, i) => (
                <button
                  key={image}
                  aria-label={`View product image ${i + 1}`}
                  aria-pressed={activeIndex === i}
                  className={activeIndex === i ? "selected" : ""}
                  onClick={() => setVisualIndex(i)}
                >
                  <img src={image} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
        <motion.div
          className="pdp-info"
          initial={reduced ? false : { opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7, delay: 0.09 }}
        >
          <p className="pdp-category">{categoryLabel}</p>
          <h1>
            {product.title}
            <span>.</span>
          </h1>
          <div className="pdp-rating">
            <Star size={17} fill="currentColor" />
            <strong>{Number(product.rating || 0).toFixed(1)}</strong>
            <span>Catalog rating</span>
            <a href="#product-reviews">
              {reviews.length
                ? `${reviews.length} customer review${reviews.length === 1 ? "" : "s"}`
                : "Write a review"}
            </a>
          </div>
          <p className="pdp-description">{product.description}</p>
          <div className="pdp-price">{currency(product.price)}</div>
          <div className="pdp-rule" />
          <label className="pdp-quantity-label">Quantity</label>
          <div className="pdp-quantity">
            <button
              aria-label="Decrease quantity"
              disabled={quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            >
              <Minus size={18} />
            </button>
            <span>{quantity}</span>
            <button
              aria-label="Increase quantity"
              disabled={quantity >= 10}
              onClick={() => setQuantity((q) => Math.min(10, q + 1))}
            >
              <Plus size={18} />
            </button>
          </div>
          <motion.button
            className="primary-button pdp-add"
            whileHover={reduced ? {} : { scale: 1.015 }}
            whileTap={reduced ? {} : { scale: 0.98 }}
            onClick={() => onAdd(product, quantity)}
          >
            <ShoppingBag size={21} /> Add to bag{" "}
            <span>{currency(product.price * quantity)}</span>
          </motion.button>
          <button className="pdp-secondary" onClick={onBag}>
            View your bag <ArrowRight size={17} />
          </button>
          <div className="pdp-assurances">
            <div>
              <CheckCircle2 size={19} />
              <span>Secure account checkout</span>
            </div>
            <div>
              <Package size={19} />
              <span>Inventory verified at checkout</span>
            </div>
          </div>
          {error && <p className="pdp-notice">{error}</p>}
        </motion.div>
      </div>
      <section className="pdp-related" aria-labelledby="pdp-related-title">
        <header className="pdp-section-heading">
          <div>
            <p className="pdp-category">DISCOVER MORE</p>
            <h2 id="pdp-related-title">
              You may also like<span>.</span>
            </h2>
          </div>
          <button className="text-button" onClick={onBack}>
            Explore all products <ArrowRight size={17} />
          </button>
        </header>
        {recommendationsLoading ? (
          <div className="pdp-related-grid">
            {[1, 2, 3, 4].map((n) => (
              <div className="pdp-skeleton" key={n} />
            ))}
          </div>
        ) : recommendations.length ? (
          <>
            <p className="pdp-related-subtitle">
              Selected from related categories and catalog ratings.
              {recommendationsCached
                ? " Showing the last available recommendations."
                : ""}
            </p>
            <div className="pdp-related-grid">
              {recommendations.map((item, index) => renderCard(item, index))}
            </div>
          </>
        ) : (
          <div className="pdp-related-empty">
            {recommendationsError || "No recommendations available right now."}
          </div>
        )}
      </section>
      <section id="product-reviews" className="pdp-reviews">
        <header className="pdp-section-heading">
          <div>
            <p className="pdp-category">CUSTOMER FEEDBACK</p>
            <h2>
              Product reviews<span>.</span>
            </h2>
          </div>
        </header>
        <div className="pdp-review-grid">
          <div className="pdp-review-list">
            {reviewsError ? (
              <p className="pdp-notice">{reviewsError}</p>
            ) : reviews.length ? (
              reviews.map((review, index) => (
                <article className="pdp-review" key={index}>
                  <strong>
                    <Star size={16} fill="currentColor" /> {review.rating}/5
                  </strong>
                  <p>{review.text}</p>
                </article>
              ))
            ) : (
              <p className="pdp-related-empty">
                Be the first to review this product.
              </p>
            )}
          </div>
          <form
            className="review-form pdp-review-form"
            onSubmit={onSubmitReview}
          >
            <label>
              Rating
              <select name="rating" defaultValue="5">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
            </label>
            <label>
              Review
              <textarea
                name="text"
                maxLength={1000}
                required
                placeholder="Share your experience"
              />
            </label>
            <button className="primary-button full" disabled={busy}>
              {user ? "Post review" : "Sign in to review"}
            </button>
          </form>
        </div>
      </section>
    </motion.div>
  );
}
