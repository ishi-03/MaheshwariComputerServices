import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { FiTrash2, FiShoppingCart, FiArrowLeft, FiMonitor, FiShield, FiTruck, FiArrowRight } from "react-icons/fi";
import { addToCart, removeFromCart } from "../redux/features/cart/cartSlice";
import ProductImage from "../components/ProductImage";
import { formatINR } from "../Utils/format";
import useDocumentTitle from "../hooks/useDocumentTitle";

const Cart = () => {
  useDocumentTitle("Cart");
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const cart = useSelector((state) => state.cart);
  const { cartItems } = cart;

  const addToCartHandler = (product, qty) => {
    dispatch(addToCart({ ...product, qty }));
  };

  const removeFromCartHandler = (id) => {
    dispatch(removeFromCart(id));
  };

  const checkoutHandler = () => {
    navigate("/login?redirect=/shipping");
  };

  const totalItems = cartItems.reduce((acc, item) => acc + item.qty, 0);
  const totalPrice = cartItems.reduce((acc, item) => acc + item.qty * item.price, 0);

  return (
    <div className="container-page py-8 sm:py-10">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <button
            onClick={() => navigate(-1)}
            className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition hover:text-brand-600"
          >
            <FiArrowLeft /> Back
          </button>
          <p className="eyebrow">Your bag</p>
          <h1 className="section-title mt-1">Shopping cart</h1>
        </div>
        <span className="badge-slate px-3 py-1 text-sm">
          {totalItems} {totalItems === 1 ? "item" : "items"}
        </span>
      </div>

      {cartItems.length === 0 ? (
        <div className="card mx-auto max-w-lg px-6 py-16 text-center animate-fade-up">
          <span className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-full bg-brand-50 text-brand-600">
            <FiShoppingCart size={34} />
          </span>
          <h2 className="text-2xl font-bold text-ink">Your cart is empty</h2>
          <p className="mx-auto mt-2 max-w-sm text-ink-muted">
            Looks like you haven&apos;t added any laptops to your cart yet.
          </p>
          <Link to="/shop" className="btn-primary mt-8 px-6 py-3">
            Continue shopping <FiArrowRight />
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Cart Items */}
          <div className="space-y-4 lg:col-span-8">
            {cartItems.map((item) => (
              <div key={item._id} className="card flex gap-4 p-4 animate-fade-up sm:p-5">
                <Link
                  to={`/product/${item.product || item._id}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-28 sm:w-28"
                >
                  {item.images?.[0] || item.image ? (
                    <ProductImage
                      src={item.images?.[0] || item.image}
                      alt={item.name}
                      widths={[96, 192]}
                      sizes="(min-width: 640px) 112px, 96px"
                      width={96}
                      height={96}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-slate-300">
                      <FiMonitor size={32} />
                    </div>
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    {item.brand && (
                      <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">{item.brand}</p>
                    )}
                    <Link
                      to={`/product/${item.product || item._id}`}
                      className="mt-0.5 line-clamp-2 font-semibold text-ink hover:text-brand-600"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1 text-sm text-ink-muted">{formatINR(item.price)} each</p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="flex items-center gap-2">
                      <label htmlFor={`qty-${item._id}`} className="text-xs font-medium text-ink-muted">
                        Qty
                      </label>
                      <select
                        id={`qty-${item._id}`}
                        className="input w-20 py-2"
                        value={item.qty}
                        onChange={(e) => addToCartHandler(item, Number(e.target.value))}
                      >
                        {[...Array(item.stock).keys()].map((x) => (
                          <option key={x + 1} value={x + 1}>
                            {x + 1}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="min-w-[6rem] text-right">
                      <p className="text-xs text-ink-muted">Total</p>
                      <p className="text-lg font-bold text-ink">{formatINR(item.qty * item.price)}</p>
                    </div>

                    <button
                      onClick={() => removeFromCartHandler(item._id)}
                      className="grid h-9 w-9 place-items-center rounded-full text-slate-400 transition hover:bg-brand-50 hover:text-brand-600"
                      title="Remove item"
                      aria-label="Remove item"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-4">
            <div className="card sticky top-24 overflow-hidden">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-lg font-semibold text-ink">Order summary</h2>
              </div>

              <div className="space-y-3 px-6 py-5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Items ({totalItems})</span>
                  <span className="font-medium text-ink">{formatINR(totalPrice)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Shipping</span>
                  <span className="text-ink-muted">Calculated at checkout</span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-4">
                  <span className="text-base font-semibold text-ink">Total</span>
                  <span className="text-2xl font-bold text-ink">{formatINR(totalPrice)}</span>
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-100 px-6 py-5">
                <button
                  onClick={checkoutHandler}
                  disabled={cartItems.length === 0}
                  className="btn-primary w-full py-3"
                >
                  Proceed to checkout <FiArrowRight />
                </button>
                <Link to="/shop" className="btn-ghost w-full">
                  Continue shopping
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 px-6 py-4 text-xs text-ink-muted">
                <span className="flex items-center gap-2">
                  <FiShield className="text-brand-600" /> Warranty included
                </span>
                <span className="flex items-center gap-2">
                  <FiTruck className="text-brand-600" /> Safe delivery
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cart;
