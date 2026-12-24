import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiSearch, FiSliders, FiX } from "react-icons/fi";
import { useGetFilteredProductsQuery } from "../redux/api/productApiSlice";
import { useFetchCategoriesQuery } from "../redux/api/categoryApiSlice";
import Loader from "../components/Loader";
import ProductCard from "./Products/ProductCard";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { formatRam, formatScreen, formatStorage, graphicsGroup, processorFamily } from "../Utils/specs";

const PAGE_SIZE = 12; // cards rendered per "page" of the infinite list

// ISO date strings sort correctly as strings (no Date objects per comparison)
const byNewest = (a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0);

const sorters = {
  newest: byNewest,
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name),
};

const byNumber = (a, b) => Number(a.value) - Number(b.value);
// "Other" last; numbers inside labels in order ("RTX 3050" before "RTX 4050")
const byLabel = (a, b) =>
  (a.label === "Other") - (b.label === "Other") || a.label.localeCompare(b.label, undefined, { numeric: true });

/**
 * Filter groups. Options come from the catalog itself, so a new RAM size or processor
 * appears as soon as such a product is added. `chips` = short values shown as buttons.
 */
const FACETS = [
  { key: "category", title: "Category", value: (p) => String(p.category?._id || p.category || "") },
  { key: "brand", title: "Brand", value: (p) => p.brand, chips: true },
  { key: "processor", title: "Processor", value: (p) => processorFamily(p.processor) },
  { key: "ram", title: "RAM", value: (p) => p.RAM, label: formatRam, sort: byNumber, chips: true },
  { key: "storage", title: "Storage (SSD)", value: (p) => p.storage, label: formatStorage, sort: byNumber, chips: true },
  { key: "screen", title: "Screen size", value: (p) => p.screenSize, label: formatScreen, sort: byNumber, chips: true },
  { key: "graphics", title: "Graphics", value: (p) => graphicsGroup(p.graphics) },
  { key: "os", title: "Operating system", value: (p) => p.os },
  { key: "touch", title: "Touch screen", value: (p) => p.s_type, label: (v) => (v === "Touch" ? "Touch" : "Non-touch"), chips: true },
];

const FilterGroup = ({ title, children }) => (
  <div className="border-b border-slate-100 p-5 last:border-0">
    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">{title}</h3>
    {children}
  </div>
);

const Chip = ({ active, disabled, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={active}
    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
      active ? "bg-brand-600 text-white shadow-sm" : "bg-slate-100 text-ink-soft hover:bg-slate-200"
    }`}
  >
    {children}
  </button>
);

/** Renders more items when the sentinel scrolls into view (infinite scroll). */
const useLoadMoreOnScroll = (onLoadMore, enabled) => {
  const sentinelRef = useRef(null);
  const callbackRef = useRef(onLoadMore);
  callbackRef.current = onLoadMore;

  useEffect(() => {
    const node = sentinelRef.current;
    if (!enabled || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && callbackRef.current(),
      { rootMargin: "600px 0px" } // start before the user reaches the end
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  return sentinelRef;
};

const Shop = () => {
  const [params, setParams] = useSearchParams();
  const search = params.get("q") || "";
  // Selected values per filter group, e.g. { ram: ["16"], brand: ["Dell"] }
  const [selected, setSelected] = useState(() => (params.get("brand") ? { brand: [params.get("brand")] } : {}));
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState("newest");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const { data: allProducts = [], isLoading, isError } = useGetFilteredProductsQuery({ checked: [], radio: [] });
  const { data: categoryList = [] } = useFetchCategoriesQuery();
  useDocumentTitle(search ? `Results for “${search}”` : "Shop refurbished laptops");

  // Typing a price re-filters the list; deferring keeps the inputs responsive
  const deferredMin = useDeferredValue(minPrice);
  const deferredMax = useDeferredValue(maxPrice);

  // Per product, computed once per catalog load (not per keystroke or click):
  // lower-cased search text and the product's value for every filter group
  const index = useMemo(
    () =>
      new Map(
        allProducts.map((p) => [
          p._id,
          {
            text: [p.name, p.brand, p.model, p.processor, p.graphics, p.os, p.description].filter(Boolean).join(" ").toLowerCase(),
            values: Object.fromEntries(FACETS.map((f) => [f.key, f.value(p) || ""])),
          },
        ])
      ),
    [allProducts]
  );
  const categoryNames = useMemo(() => new Map(categoryList.map((c) => [c._id, c.name])), [categoryList]);

  // Search, price and stock (everything except the filter groups)
  const baseProducts = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const min = deferredMin === "" ? 0 : Number(deferredMin);
    const max = deferredMax === "" ? Infinity : Number(deferredMax);
    return allProducts.filter((p) => {
      if (words.length && !words.every((w) => index.get(p._id).text.includes(w))) return false;
      if (p.price < min || p.price > max) return false;
      if (inStockOnly && !(p.stock > 0)) return false;
      return true;
    });
  }, [allProducts, index, search, deferredMin, deferredMax, inStockOnly]);

  const { products, facets } = useMemo(() => {
    const active = FACETS.filter((f) => selected[f.key]?.length);
    const passes = (p, ignoredKey) => {
      const { values } = index.get(p._id);
      return active.every((f) => f.key === ignoredKey || selected[f.key].includes(values[f.key]));
    };

    const products = baseProducts.filter((p) => passes(p)).sort(sorters[sort]);

    // Each option's count respects every other selected group, so it shows what a click would give
    const facets = FACETS.map((f) => {
      const counts = new Map();
      for (const p of allProducts) {
        const value = index.get(p._id).values[f.key];
        if (value) counts.set(value, 0);
      }
      for (const p of baseProducts) {
        const value = index.get(p._id).values[f.key];
        if (value && passes(p, f.key)) counts.set(value, counts.get(value) + 1);
      }
      const options = [...counts]
        .map(([value, count]) => ({
          value,
          count,
          label: f.key === "category" ? categoryNames.get(value) || "Other" : f.label ? f.label(value) : value,
        }))
        .sort(f.sort || byLabel);
      return { ...f, options };
    }).filter((f) => f.options.length > 1 || selected[f.key]?.length);

    return { products, facets };
  }, [allProducts, baseProducts, index, selected, sort, categoryNames]);

  const isSelected = (key, value) => Boolean(selected[key]?.includes(value));
  const toggle = (key, value) =>
    setSelected((prev) => {
      const list = prev[key] || [];
      return { ...prev, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] };
    });

  // Render the list progressively; start again from the top whenever the result set changes
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => setVisibleCount(PAGE_SIZE), [products]);
  const visibleProducts = products.slice(0, visibleCount);
  const hasMore = visibleCount < products.length;
  const showMore = () => setVisibleCount((n) => n + PAGE_SIZE);
  const sentinelRef = useLoadMoreOnScroll(showMore, hasMore);

  const activeChips = FACETS.flatMap((f) =>
    (selected[f.key] || []).map((value) => ({
      key: f.key,
      value,
      label: facets.find((g) => g.key === f.key)?.options.find((o) => o.value === value)?.label || value,
    }))
  );
  const activeCount = activeChips.length + (minPrice || maxPrice ? 1 : 0) + (inStockOnly ? 1 : 0) + (search ? 1 : 0);

  const clearAll = () => {
    setSelected({});
    setMinPrice("");
    setMaxPrice("");
    setInStockOnly(false);
    setParams({});
  };

  const filters = (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <FiSliders /> Filters
        </p>
        {activeCount > 0 && (
          <button onClick={clearAll} className="text-sm font-medium text-brand-600 hover:text-brand-700">
            Clear all
          </button>
        )}
      </div>

      {facets.map((f) => (
        <FilterGroup key={f.key} title={f.title}>
          {f.chips ? (
            <div className="flex flex-wrap gap-2">
              {f.options.map((o) => {
                const active = isSelected(f.key, o.value);
                return (
                  <Chip key={o.value} active={active} disabled={!o.count && !active} onClick={() => toggle(f.key, o.value)}>
                    {o.label} <span className={`text-xs ${active ? "text-white/80" : "text-ink-muted"}`}>{o.count}</span>
                  </Chip>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {f.options.map((o) => {
                const active = isSelected(f.key, o.value);
                const disabled = !o.count && !active;
                return (
                  <label
                    key={o.value}
                    className={`flex items-center gap-3 text-sm ${disabled ? "cursor-not-allowed text-slate-400" : "cursor-pointer text-ink-soft"}`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      disabled={disabled}
                      onChange={() => toggle(f.key, o.value)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                    <span className="flex-1">{o.label}</span>
                    <span className="text-xs text-ink-muted">{o.count}</span>
                  </label>
                );
              })}
            </div>
          )}
        </FilterGroup>
      ))}

      <FilterGroup title="Price (₹)">
        <div className="flex items-center gap-2">
          <input type="number" min="0" inputMode="numeric" placeholder="Min" aria-label="Minimum price" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="input" />
          <span className="text-slate-400" aria-hidden="true">–</span>
          <input type="number" min="0" inputMode="numeric" placeholder="Max" aria-label="Maximum price" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="input" />
        </div>
      </FilterGroup>

      <FilterGroup title="Availability">
        <label className="flex cursor-pointer items-center gap-3 text-sm text-ink-soft">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          In stock only
        </label>
      </FilterGroup>
    </div>
  );

  return (
    <div className="pb-8">
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-8">
          <p className="eyebrow">Shop</p>
          <h1 className="section-title mt-1">{search ? `Results for “${search}”` : "All products"}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {isLoading ? "Loading…" : `${products.length} of ${allProducts.length} products`}
          </p>
        </div>
      </div>

      <div className="container-page py-8">
        <div className="lg:grid lg:grid-cols-[260px_1fr] lg:gap-8">
          <aside className="hidden lg:block">
            <div className="scroll-thin sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto">{filters}</div>
          </aside>

          <div>
            {/* Toolbar */}
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => setFiltersOpen(true)} className="btn-secondary lg:hidden" aria-expanded={filtersOpen}>
                <FiSliders /> Filters {activeCount > 0 && <span className="badge-red">{activeCount}</span>}
              </button>

              {search && (
                <span className="badge-slate py-1.5 pl-3 pr-1.5 text-sm">
                  <FiSearch /> {search}
                  <button
                    onClick={() => {
                      params.delete("q");
                      setParams(params);
                    }}
                    className="ml-1 rounded-full p-0.5 hover:bg-slate-200"
                    aria-label="Clear search"
                  >
                    <FiX />
                  </button>
                </span>
              )}

              {activeChips.map((c) => (
                <span key={`${c.key}:${c.value}`} className="badge-slate py-1.5 pl-3 pr-1.5 text-sm">
                  {c.label}
                  <button
                    onClick={() => toggle(c.key, c.value)}
                    className="ml-1 rounded-full p-0.5 hover:bg-slate-200"
                    aria-label={`Remove filter ${c.label}`}
                  >
                    <FiX />
                  </button>
                </span>
              ))}

              <div className="ml-auto flex items-center gap-2 text-sm">
                <label htmlFor="shop-sort" className="text-ink-muted">Sort by</label>
                <select id="shop-sort" value={sort} onChange={(e) => setSort(e.target.value)} className="input w-auto py-2">
                  <option value="newest">Newest</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="name">Name</option>
                </select>
              </div>
            </div>

            {isLoading ? (
              <Loader label="Loading products…" />
            ) : isError ? (
              <div className="card p-12 text-center text-ink-muted">Could not load products. Please try again.</div>
            ) : products.length === 0 ? (
              <div className="card p-12 text-center">
                <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                  <FiSearch size={24} />
                </div>
                <p className="text-lg font-semibold text-ink">No products match</p>
                <p className="mt-1 text-sm text-ink-muted">Try removing a filter or searching for something else.</p>
                {activeCount > 0 && (
                  <button onClick={clearAll} className="btn-primary mt-5">
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleProducts.map((p, i) => (
                    <ProductCard key={p._id} product={p} priority={i === 0} />
                  ))}
                </div>
                {hasMore && (
                  <div ref={sentinelRef} className="mt-8 flex justify-center">
                    <button type="button" onClick={showMore} className="btn-secondary">
                      Show more ({products.length - visibleCount} left)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile filter drawer */}
      {filtersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setFiltersOpen(false)} aria-hidden="true" />
          <div role="dialog" aria-modal="true" aria-label="Filters" className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm flex-col bg-slate-50 shadow-2xl">
            <div className="flex justify-end p-4 pb-3">
              <button onClick={() => setFiltersOpen(false)} className="btn-secondary px-3">
                <FiX /> Close
              </button>
            </div>
            <div className="scroll-thin flex-1 overflow-y-auto px-4 pb-4">{filters}</div>
            {/* Always visible, however long the filter list is */}
            <div className="border-t border-slate-200 bg-white p-4">
              <button onClick={() => setFiltersOpen(false)} className="btn-primary w-full">
                Show {products.length} products
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Shop;
