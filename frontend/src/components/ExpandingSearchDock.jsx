// Adapted from https://21st.dev/@moumensoliman/components/expanding-search-dock-shadcnui
import { AnimatePresence, motion } from "motion/react";
import { Search, X } from "lucide-react";
import { useState } from "react";

export function ExpandingSearchDock({
  onSearch,
  placeholder = "Search products…",
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const collapse = () => {
    setIsExpanded(false);
    setQuery("");
  };
  const submit = (event) => {
    event.preventDefault();
    onSearch(query.trim());
    collapse();
  };
  return (
    <div className="expanding-search">
      <AnimatePresence mode="wait">
        {!isExpanded ? (
          <motion.button
            key="icon"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            onClick={() => setIsExpanded(true)}
            className="icon-button"
            aria-label="Expand product search"
          >
            <Search size={21} />
          </motion.button>
        ) : (
          <motion.form
            key="input"
            initial={{ width: 42, opacity: 0 }}
            animate={{ width: "min(330px, 68vw)", opacity: 1 }}
            exit={{ width: 42, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            onSubmit={submit}
            className="search-dock-form"
          >
            <motion.div
              initial={{ backdropFilter: "blur(0px)" }}
              animate={{ backdropFilter: "blur(16px)" }}
              className="search-dock-inner"
            >
              <Search size={18} />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                aria-label="Search products"
                onKeyDown={(e) => {
                  if (e.key === "Escape") collapse();
                }}
              />
              <motion.button
                type="submit"
                whileHover={{ scale: 1.08 }}
                aria-label="Submit search"
              >
                <Search size={16} />
              </motion.button>
              <motion.button
                type="button"
                onClick={collapse}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                aria-label="Close search"
              >
                <X size={17} />
              </motion.button>
            </motion.div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
