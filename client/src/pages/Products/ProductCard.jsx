import { memo } from "react";
import { Link } from "react-router-dom";
import { useStore } from "react-redux";
import { toast } from "react-toastify";
import { FiCpu, FiShield, FiShoppingCart } from "react-icons/fi";
import { FaStar } from "react-icons/fa";
import { addToCart } from "../../redux/features/cart/cartSlice";
import HeartIcon from "./HeartIcon";
import DeviceArt from "../../components/DeviceArt";
import ProductImage from "../../components/ProductImage";
import { formatINR } from "../../Utils/format";
import { priceInfo } from "../../Utils/price";
import { averageRating } from "../../Utils/rating";
import { formatRam, formatScreen, formatStorage, formatWarranty, graphicsCard, shortName } from "../../Utils/specs";

const LOW_STOCK = 3;
const CARD_IMAGE_WIDTHS = [320, 480, 640];
// Matches the shop grid: 1 col on phones, 2 cols on tablets, 2–3 cols beside the filter sidebar
const CARD_IMAGE_SIZES = "(min-width: 1280px) 320px, (min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw";

/** A price the customer does not pay, crossed out under its label. */
const ComparePrice = ({ label, value }) => (
  <div>
    <dt className="text-ink-muted">{label}</dt>
    <dd className="font-semibold text-slate-500 line-through">{formatINR(value)}</dd>
  </div>
);

/**
 * Product tile used by every product grid: home, shop, favourites and related products.
 * Memoized: list re-renders (filters, sorting) skip cards whose product did not change.
 * Pass `priority` for a card that is visible on first paint (its image may be the LCP element),
 * and `imageSizes` when the grid differs from the shop grid.
 */
const ProductCard = ({ product, priority = false, imageSizes = CARD_IMAGE_SIZES }) => {
  const store = useStore(); // read on click only, so cart changes don't re-render every card

  const title = shortName(product.name);
  const { sell, mrp, online, saving, discount } = priceInfo(product);
  const rating = averageRating(product.reviews);
  const soldOut = !(product.stock > 0);

  const chips = [
    product.RAM && `${formatRam(product.RAM)} RAM`,
    product.storage && `${formatStorage(product.storage)} SSD`,
    [formatScreen(product.screenSize), product.display].filter(Boolean).join(" "),
    product.s_type === "Touch" && "Touch",
    graphicsCard(product.graphics),
  ].filter(Boolean);

  const addToCartHandler = () => {
    if (store.getState().cart.cartItems.some((item) => item._id === product._id)) {
      toast.info(`${title} is already in your cart`);
      return;
    }
    store.dispatch(addToCart({ ...product, qty: 1 }));
    toast.success(`${title} added to cart`);
  };

  return (
    <article className="group card-hover relative flex h-full flex-col overflow-hidden animate-fade-up">
      {/* Photo */}
      <div className="relative aspect-[4/3] overflow-hidden border-b border-slate-100 bg-white">
        {product.images?.[0] ? (
          <ProductImage
            src={product.images[0]}
            alt={product.name}
            widths={CARD_IMAGE_WIDTHS}
            sizes={imageSizes}
            width={640}
            height={480}
            priority={priority}
            className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <DeviceArt product={product} caption />
        )}

        {discount > 0 && (
          <span className="badge absolute left-3 top-3 bg-brand-600 px-3 py-1 text-white shadow-sm">{discount}% OFF</span>
        )}
        {soldOut ? (
          <span className="badge absolute bottom-3 left-3 bg-ink/85 px-3 py-1 text-white">Sold out</span>
        ) : product.stock <= LOW_STOCK ? (
          <span className="badge absolute bottom-3 left-3 bg-amber-500 px-3 py-1 text-ink shadow-sm">
            Only {product.stock} left
          </span>
        ) : null}
        <div className="absolute right-3 top-3 z-10">
          <HeartIcon product={product} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-brand-600">{product.brand}</span>
          {rating > 0 ? (
            <span className="flex items-center gap-1 font-semibold text-ink-soft">
              <FaStar className="text-amber-400" aria-hidden="true" /> {rating.toFixed(1)}
              <span className="font-normal text-ink-muted">({product.reviews.length})</span>
            </span>
          ) : (
            product.warranty && (
              <span className="flex min-w-0 items-center gap-1 text-ink-muted">
                <FiShield className="shrink-0 text-emerald-600" aria-hidden="true" />
                <span className="truncate">{formatWarranty(product.warranty)}</span>
              </span>
            )
          )}
        </div>

        {/* The link covers the whole card; the heart and the button sit above it */}
        <h3 className="mt-1.5 line-clamp-2 font-sans text-base font-semibold leading-snug text-ink group-hover:text-brand-600">
          <Link to={`/product/${product._id}`} title={product.name} className="after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        {product.color && <p className="mt-0.5 truncate text-xs text-ink-muted">{product.color}</p>}

        {product.processor && (
          <p className="mt-3 flex items-center gap-2 text-sm text-ink-soft">
            <FiCpu className="shrink-0 text-brand-600" aria-hidden="true" />
            <span className="truncate">{product.processor}</span>
          </p>
        )}
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <li key={chip} className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-ink-soft">
              {chip}
            </li>
          ))}
        </ul>

        {/* Prices */}
        <div className="mt-auto pt-4">
          {(mrp > 0 || online > 0) && (
            <dl className="mb-3 flex gap-6 rounded-xl bg-slate-50 px-3 py-2 text-xs">
              {mrp > 0 && <ComparePrice label="MRP" value={mrp} />}
              {online > 0 && <ComparePrice label="Online price" value={online} />}
            </dl>
          )}
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs text-ink-muted">Our price</p>
              <p className="font-display text-xl font-bold leading-tight text-ink">{formatINR(sell)}</p>
              {saving > 0 && <p className="mt-0.5 text-xs font-semibold text-emerald-700">You save {formatINR(saving)}</p>}
            </div>
            <button
              type="button"
              onClick={addToCartHandler}
              disabled={soldOut}
              className="btn-primary relative z-10 shrink-0 px-4"
              aria-label={soldOut ? `${title} is sold out` : `Add ${title} to cart`}
            >
              <FiShoppingCart aria-hidden="true" /> {soldOut ? "Sold out" : "Add"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

export default memo(ProductCard);
