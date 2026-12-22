import { Link } from "react-router-dom";
import HeartIcon from "./HeartIcon";
import { useDispatch, useSelector } from "react-redux";
import { addToCart } from "../../redux/features/cart/cartSlice";
import { toast } from "react-toastify";
import { FiShoppingCart, FiMonitor } from "react-icons/fi";
import ProductImage from "../../components/ProductImage";
import { formatINR } from "../../Utils/format";

// Rendered in the "Related products" grid: 1 / 2 (sm) / 4 (lg) columns inside a padded card
const CARD_IMAGE_WIDTHS = [320, 480, 640];
const CARD_IMAGE_SIZES = "(min-width: 1280px) 280px, (min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw";

const SmallProduct = ({ product }) => {
  const dispatch = useDispatch();
  const cartItems = useSelector((state) => state.cart.cartItems);

  const addToCartHandler = (product, qty) => {
    const isInCart = cartItems.find((item) => item._id === product._id);
    if (isInCart) {
      toast.info("Item is already in your cart", {
        position: "top-right",
        autoClose: 2000,
      });
    } else {
      dispatch(addToCart({ ...product, qty }));
      toast.success("Item added successfully", {
        position: "top-right",
        autoClose: 2000,
      });
    }
  };

  const img = product.images?.[0] || product.image;
  const mrp = Number(product.originalPrice) || 0;
  const saving = mrp > product.price ? mrp - product.price : 0;

  return (
    <div className="group card-hover flex h-full w-full flex-col overflow-hidden">
      <Link to={`/product/${product._id}`} className="relative block aspect-[4/3] overflow-hidden bg-slate-100">
        {img ? (
          <ProductImage
            src={img}
            alt={product.name}
            widths={CARD_IMAGE_WIDTHS}
            sizes={CARD_IMAGE_SIZES}
            width={640}
            height={480}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full place-items-center text-slate-300">
            <FiMonitor size={40} />
          </div>
        )}
        <div className="absolute right-3 top-3 z-10">
          <HeartIcon product={product} />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        {product.brand && (
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">{product.brand}</span>
        )}
        <Link to={`/product/${product._id}`}>
          <h3 className="mt-1 line-clamp-2 font-sans text-sm font-semibold leading-snug text-ink hover:text-brand-600">
            {product.name}
          </h3>
        </Link>

        <div className="mt-3 flex flex-wrap items-baseline gap-2">
          <span className="text-lg font-bold text-ink">{formatINR(product.price)}</span>
          {saving > 0 && (
            <>
              <span className="text-xs text-ink-muted line-through">{formatINR(mrp)}</span>
              <span className="badge-green">Save {formatINR(saving)}</span>
            </>
          )}
        </div>

        <div className="mt-auto pt-4">
          <button onClick={() => addToCartHandler(product, 1)} className="btn-primary w-full py-2">
            <FiShoppingCart /> Add to cart
          </button>
        </div>
      </div>
    </div>
  );
};

export default SmallProduct;
