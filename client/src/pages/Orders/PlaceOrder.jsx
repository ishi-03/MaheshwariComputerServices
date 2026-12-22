import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import { FiMapPin, FiCreditCard, FiCheckCircle, FiMonitor, FiEdit2, FiLock } from "react-icons/fi";
import Message from "../../components/Message";
import ProgressSteps from "../../components/ProgressSteps";
import Loader from "../../components/Loader";
import { useCreateOrderMutation } from "../../redux/api/orderApiSlice.js";
import { clearCartItems } from "../../redux/features/cart/cartSlice.js";
import ProductImage from "../../components/ProductImage";
import { formatINR } from "../../Utils/format";
import { getErrorMessage } from "../../Utils/errors";
import useDocumentTitle from "../../hooks/useDocumentTitle";

const PlaceOrder = () => {
  useDocumentTitle("Review order");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const cart = useSelector((state) => state.cart);

  const [createOrder, { isLoading }] = useCreateOrderMutation();

  useEffect(() => {
    if (!cart.shippingAddress.address) {
      navigate("/shipping");
    }
  }, [cart.shippingAddress.address, navigate]);

  const placeOrderHandler = async () => {
    try {
      const res = await createOrder({
        orderItems: cart.cartItems.map((item) => ({
          ...item,
          product: item.product || item._id,
        })),
        shippingAddress: cart.shippingAddress,
        paymentMethod: cart.paymentMethod,
        itemsPrice: cart.itemsPrice,
        shippingPrice: cart.shippingPrice,
        taxPrice: cart.taxPrice,
        totalPrice: cart.totalPrice,
      }).unwrap();

      dispatch(clearCartItems());
      navigate(`/order/${res._id}`);
    } catch (err) {
      toast.error(getErrorMessage(err, "Order creation failed"));
    }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-8">
        <ProgressSteps step1 step2 step3 />
      </div>

      <div className="mb-8">
        <p className="eyebrow">Checkout</p>
        <h1 className="section-title mt-1">Review your order</h1>
        <p className="mt-2 text-ink-muted">Please review your order details before placing your order.</p>
      </div>

      {cart.cartItems.length === 0 ? (
        <div className="card p-8 text-center">
          <Message>Your cart is empty</Message>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Order Items */}
          <div className="space-y-6 lg:col-span-2">
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <h2 className="text-lg font-semibold text-ink">Order items</h2>
                <span className="badge-slate">{cart.cartItems.length} products</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {cart.cartItems.map((item, index) => (
                  <li key={index} className="flex items-center gap-4 px-6 py-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      {item.images?.[0] || item.image ? (
                        <ProductImage
                          src={item.images?.[0] || item.image}
                          alt={item.name}
                          widths={[96, 192]}
                          sizes="64px"
                          width={64}
                          height={64}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-slate-300">
                          <FiMonitor size={24} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/product/${item.product || item._id}`}
                        className="line-clamp-2 text-sm font-semibold text-ink hover:text-brand-600"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {item.qty} × {formatINR(item.price)}
                      </p>
                    </div>
                    <p className="whitespace-nowrap text-sm font-bold text-ink">{formatINR(+item.qty * +item.price)}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="card p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 font-semibold text-ink">
                    <FiMapPin className="text-brand-600" /> Shipping address
                  </h3>
                  <Link to="/shipping" className="btn-ghost px-2 py-1 text-xs">
                    <FiEdit2 /> Edit
                  </Link>
                </div>
                <div className="space-y-0.5 text-sm text-ink-soft">
                  <p>{cart.shippingAddress.address}</p>
                  <p>
                    {cart.shippingAddress.city}, {cart.shippingAddress.postalCode}
                  </p>
                  <p>{cart.shippingAddress.country}</p>
                </div>
              </div>

              <div className="card p-6">
                <h3 className="mb-4 flex items-center gap-2 font-semibold text-ink">
                  <FiCreditCard className="text-brand-600" /> Payment method
                </h3>
                <p className="text-sm font-medium text-ink-soft">{cart.paymentMethod}</p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                  <FiLock /> Secure checkout
                </p>
              </div>
            </div>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="card sticky top-24 overflow-hidden">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-lg font-semibold text-ink">Order summary</h2>
              </div>
              <div className="space-y-3 px-6 py-5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Items</span>
                  <span className="font-medium text-ink">{formatINR(cart.itemsPrice)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Shipping</span>
                  <span className="font-medium text-ink">{formatINR(cart.shippingPrice)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Tax</span>
                  <span className="font-medium text-ink">{formatINR(cart.taxPrice)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-4">
                  <span className="text-base font-semibold text-ink">Total</span>
                  <span className="text-2xl font-bold text-ink">{formatINR(cart.totalPrice)}</span>
                </div>
              </div>
              <div className="px-6 pb-6">
                <button
                  type="button"
                  className="btn-primary w-full py-3"
                  disabled={cart.cartItems.length === 0 || isLoading}
                  onClick={placeOrderHandler}
                >
                  {isLoading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <FiCheckCircle /> Place order
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isLoading && <Loader />}
    </div>
  );
};

export default PlaceOrder;
