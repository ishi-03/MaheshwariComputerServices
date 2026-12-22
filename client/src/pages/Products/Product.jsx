import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { FiShoppingCart, FiMonitor } from "react-icons/fi";
import { addToCart } from "../../redux/features/cart/cartSlice";
import HeartIcon from "./HeartIcon";
import ProductImage from "../../components/ProductImage";
import { formatINR } from "../../Utils/format";

// Rendered in the Favorites grid: 1 / 2 (sm) / 3 (lg) / 4 (xl) columns inside the 1280px container
const CARD_IMAGE_WIDTHS = [320, 480, 640];
const CARD_IMAGE_SIZES = "(min-width: 1280px) 288px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

const Product = ({ product }) => {
  const dispatch = useDispatch();
  const cartItems = useSelector((state) => state.cart.cartItems);

  const addToCartHandler = () => {
    const exists = cartItems.find((item) => item._id === product._id);
    if (exists) {
      toast.info("Item is already in your cart", { autoClose: 2000 });
    } else {
      dispatch(addToCart({ ...product, qty: 1 }));
      toast.success("Item added successfully", { autoClose: 2000 });
    }
  };

  const img = product.images?.[0] || product.image;
  const mrp = Number(product.originalPrice) || 0;
  const discount = mrp > product.price ? Math.round(((mrp - product.price) / mrp) * 100) : 0;

  return (
    <div className="group card-hover flex h-full flex-col overflow-hidden animate-fade-up">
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
            <FiMonitor size={48} />
          </div>
        )}
        {discount > 0 && (
          <span className="badge absolute left-3 top-3 bg-brand-600 text-white shadow-sm">-{discount}%</span>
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
          <h3 className="mt-1 line-clamp-2 font-sans text-[15px] font-semibold leading-snug text-ink hover:text-brand-600">
            {product.name}
          </h3>
        </Link>

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div>
            <p className="text-xl font-bold text-ink">{formatINR(product.price)}</p>
            {discount > 0 && <p className="text-xs text-ink-muted line-through">{formatINR(mrp)}</p>}
          </div>
          <button onClick={addToCartHandler} className="btn-primary px-3.5 py-2" aria-label="Add to cart">
            <FiShoppingCart /> <span>Add</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Product;
