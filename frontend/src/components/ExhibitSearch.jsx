import React, { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";

export default function ExhibitSearch({ items, onSelect, currency, disabled }) {
  const host = useRef(null);
  const input = useRef(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = items.filter((item) => {
    const searchable =
      `${item.title} ${item.category || ""} ${item.brand || ""}`.toLowerCase();
    return terms.every((term) => searchable.includes(term));
  });

  useEffect(() => {
    if (!open) return;
    const close = (event) => {
      if (!host.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const list = host.current?.querySelector(".exhibit-search-results");
    const selected = list?.querySelector('[aria-selected="true"]');
    if (!selected) return;
    const bounds = list.getBoundingClientRect();
    const row = selected.getBoundingClientRect();
    if (row.top < bounds.top) list.scrollTop += row.top - bounds.top;
    else if (row.bottom > bounds.bottom)
      list.scrollTop += row.bottom - bounds.bottom;
  }, [active, open]);

  function select(item) {
    setOpen(false);
    setQuery("");
    input.current?.blur();
    onSelect(item);
  }

  function handleKey(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      input.current?.blur();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((index) =>
        Math.max(
          0,
          Math.min(
            results.length - 1,
            index + (event.key === "ArrowDown" ? 1 : -1),
          ),
        ),
      );
    } else if (event.key === "Enter" && open && results[active]) {
      event.preventDefault();
      select(results[active]);
    }
  }

  return (
    <div
      className="exhibit-search"
      ref={host}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className="exhibit-search-field">
        <Search size={16} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-label="Search exhibition products"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && results[active]
              ? `${listId}-${results[active].id}`
              : undefined
          }
          placeholder="Search products"
          value={query}
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={handleKey}
        />
        {query && (
          <button
            className="exhibit-search-clear"
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setActive(0);
              input.current?.focus();
            }}
          >
            <X size={14} />
          </button>
        )}
      </div>
      {open && (
        <div
          className="exhibit-search-results"
          id={listId}
          role="listbox"
          aria-label="Matching products"
        >
          {results.length === 0 ? (
            <p role="status">No matching products.</p>
          ) : (
            results.map((item, index) => (
              <button
                type="button"
                key={item.id}
                id={`${listId}-${item.id}`}
                role="option"
                aria-selected={index === active}
                onPointerMove={() => setActive(index)}
                onClick={() => select(item)}
              >
                <img src={item.image} alt="" loading="lazy" />
                <span>
                  <strong>{item.title}</strong>
                  <small>{currency(item.price)}</small>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
