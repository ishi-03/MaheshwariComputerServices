import { memo } from "react";
import { Link } from "react-router-dom";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import { FiShoppingCart, FiCpu, FiHardDrive, FiMonitor } from "react-icons/fi";
import { FaStar } from "react-icons/fa";
import { BsGpuCard } from "react-icons/bs";
import { addToCart } from "../../redux/features/cart/cartSlice";
import HeartIcon from "./HeartIcon";
import ProductImage from "../../components/ProductImage";
import { formatINR } from "../../Utils/format";
import { averageRating } from "../../Utils/rating";
import { formatRam, formatScreen, formatStorage, graphicsCard } from "../../Utils/specs";

const CARD_IMAGE_WIDTHS = [320, 480, 640];
// Matches the shop grid: 1 col on phones, 2 cols on tablets, 2–3 cols beside the filter sidebar
const CARD_IMAGE_SIZES = "(min-width: 1280px) 320px, (min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw";

/**
 * Product tile used by the shop and home grids.
 * Memoized: list re-renders (filters, sorting) skip cards whose product did not change.
 * Pass `priority` for a card that is visible on first paint (its image may be the LCP element),
 * and `imageSizes` when the grid differs from the shop grid.
 */
const ProductCard = ({ p, priority = false, imageSizes = CARD_IMAGE_SIZES }) => {
  const dispatch = useDispatch();

  const addToCartHandler = (e) => {
    e.preventDefault();
    dispatch(addToCart({ ...p, qty: 1 }));
    toast.success(`${p.name} added to cart`);
  };

  const mrp = Number(p.originalPrice) || 0;
  const discount = mrp > p.price ? Math.round(((mrp - p.price) / mrp) * 100) : 0;
  const rating = averageRating(p.reviews);
  const outOfStock = !p.stock || p.stock <= 0;

  const memory = [p.RAM && `${formatRam(p.RAM)} RAM`, p.storage && `${formatStorage(p.storage)} SSD`].filter(Boolean);
  const screen = [formatScreen(p.screenSize), p.display, p.s_type === "Touch" && "Touch"].filter(Boolean);
  const card = graphicsCard(p.graphics);
  const specs = [
    p.processor && { icon: FiCpu, text: p.processor },
    memory.length > 0 && { icon: FiHardDrive, text: memory.join(" · ") },
    screen.length > 0 && { icon: FiMonitor, text: screen.join(" ") },
    card && { icon: BsGpuCard, text: card },
  ].filter(Boolean);

  return (
    <Link
      to={`/product/${p._id}`}
      className="group card-hover flex h-full flex-col overflow-hidden animate-fade-up"
    >
      {/* Image */}
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        {p.images?.[0] ? (
          <ProductImage
            src={p.images[0]}
            alt={p.name}
            widths={CARD_IMAGE_WIDTHS}
            sizes={imageSizes}
            width={640}
            height={480}
            priority={priority}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full place-items-center text-slate-300">
            <FiMonitor size={48} aria-hidden="true" />
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {discount > 0 && <span className="badge bg-brand-600 text-white shadow-sm">-{discount}%</span>}
          {outOfStock ? (
            <span className="badge bg-ink/80 text-white">Sold out</span>
          ) : p.stock <= 3 ? (
            <span className="badge bg-amber-500 text-white">Only {p.stock} left</span>
          ) : null}
        </div>

        <div className="absolute right-3 top-3">
          <HeartIcon product={p} />
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">{p.brand}</span>
          {rating > 0 && (
            <span className="flex items-center gap-1 text-xs font-semibold text-ink-soft">
              <FaStar className="text-amber-400" aria-hidden="true" /> {rating.toFixed(1)}
              <span className="font-normal text-ink-muted">({p.reviews.length})</span>
            </span>
          )}
        </div>

        <h3 className="line-clamp-2 min-h-[2.75rem] font-sans text-[15px] font-semibold leading-snug text-ink">
          {p.name}
        </h3>

        {specs.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {specs.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2 truncate text-xs text-ink-muted">
                <Icon className="shrink-0 text-slate-400" aria-hidden="true" /> <span className="truncate">{text}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div>
            <p className="text-xl font-bold text-ink">{formatINR(p.price)}</p>
            {discount > 0 && <p className="text-xs text-ink-muted line-through">{formatINR(mrp)}</p>}
          </div>
          <button
            onClick={addToCartHandler}
            disabled={outOfStock}
            className="btn-primary px-3.5 py-2"
            aria-label={`Add ${p.name} to cart`}
          >
            <FiShoppingCart aria-hidden="true" /> <span className="hidden sm:inline">Add</span>
          </button>
        </div>
      </div>
    </Link>
  );
};

export default memo(ProductCard);
