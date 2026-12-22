import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import Message from "../../components/Message";
import Loader from "../../components/Loader";
import ProductImage from "../../components/ProductImage";
import { formatINR } from "../../Utils/format";
import { getErrorMessage } from "../../Utils/errors";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import {
  useDeliverOrderMutation,
  useGetOrderDetailsQuery,
  useCreateRazorpayOrderMutation,
  useVerifyRazorpayPaymentMutation,
} from "../../redux/api/orderApiSlice";
import {
  FiCheckCircle,
  FiXCircle,
  FiTruck,
  FiClock,
  FiMonitor,
  FiMapPin,
  FiUser,
  FiMail,
  FiCreditCard,
  FiCheck,
} from "react-icons/fi";

const RAZORPAY_SDK = "https://checkout.razorpay.com/v1/checkout.js";

// Razorpay checkout is only needed on this page, so it is loaded on demand
// instead of render-blocking every page from index.html
const loadRazorpayScript = () =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = RAZORPAY_SDK;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load the payment gateway. Please check your connection."));
    document.body.appendChild(script);
  });

const Order = () => {
  const { id: orderId } = useParams();
  const { data: order, refetch, isLoading, error } = useGetOrderDetailsQuery(orderId);
  useDocumentTitle("Order details");
  const [deliverOrder, { isLoading: loadingDeliver }] = useDeliverOrderMutation();
  const [createRazorpayOrder] = useCreateRazorpayOrderMutation();
  const [verifyRazorpayPayment] = useVerifyRazorpayPaymentMutation();
  const { userInfo } = useSelector((state) => state.auth);
  const [startingPayment, setStartingPayment] = useState(false);


  const handlePayment = async () => {
    setStartingPayment(true);
    try {
      await loadRazorpayScript();
      // The server takes the amount from the saved order and returns the public key id
      const razorpayOrder = await createRazorpayOrder({ orderId: order._id }).unwrap();

      const checkout = new window.Razorpay({
        key: razorpayOrder.key,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        order_id: razorpayOrder.id,
        name: "Maheshwari Computer Services",
        handler: async (response) => {
          try {
            await verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              orderId: order._id,
            }).unwrap();
            toast.success("Payment successful");
            refetch();
          } catch (err) {
            toast.error(getErrorMessage(err, "Payment could not be verified. Please contact us."));
          }
        },
        prefill: {
          name: userInfo?.username,
          email: userInfo?.email,
        },
        theme: {
          color: "#dc2626",
        },
      });
      checkout.open();
    } catch (err) {
      toast.error(getErrorMessage(err, "Payment initialization failed"));
    } finally {
      setStartingPayment(false);
    }
  };

  const deliverHandler = async () => {
    try {
      await deliverOrder(orderId).unwrap();
      refetch();
      toast.success("Order marked as delivered");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not update the order"));
    }
  };

  if (isLoading)
    return (
      <div className="container-page flex min-h-[400px] items-center justify-center py-10">
        <Loader />
      </div>
    );
  if (error)
    return (
      <div className="container-page py-10">
        <Message variant="danger">{getErrorMessage(error, "Something went wrong.")}</Message>
      </div>
    );

  const addr = order.shippingAddress || {};

  return (
    <div className="container-page py-8 sm:py-10">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Order</p>
          <h1 className="section-title mt-1">Order details</h1>
          <p className="mt-1 break-all font-mono text-xs text-ink-muted">#{order._id}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {order.isPaid ? (
            <span className="badge-green px-3 py-1 text-sm">
              <FiCheckCircle /> Paid
            </span>
          ) : (
            <span className="badge-red px-3 py-1 text-sm">
              <FiXCircle /> Unpaid
            </span>
          )}
          {order.isDelivered ? (
            <span className="badge-green px-3 py-1 text-sm">
              <FiTruck /> Delivered
            </span>
          ) : (
            <span className="badge-amber px-3 py-1 text-sm">
              <FiClock /> Processing
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Order Items */}
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-ink">Order items</h2>
            </div>
            {order.orderItems.length === 0 ? (
              <div className="p-6">
                <Message>Order is empty</Message>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {order.orderItems.map((item, index) => {
                  const img = item.image || item.images?.[0];
                  return (
                    <li key={index} className="flex items-center gap-4 px-6 py-4">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                        {img ? (
                          <ProductImage
                            src={img}
                            alt={item.name}
                            widths={[96, 192]}
                            sizes="64px"
                            width={64}
                            height={64}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full place-items-center text-slate-300">
                            <FiMonitor size={24} aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/product/${item.product}`}
                          className="line-clamp-2 text-sm font-semibold text-ink transition hover:text-brand-600"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Qty {item.qty} × {formatINR(item.price)}
                        </p>
                      </div>
                      <p className="whitespace-nowrap text-sm font-bold text-ink">{formatINR(item.qty * item.price)}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Shipping Info */}
          <div className="card p-6">
            <h3 className="mb-5 flex items-center gap-2 font-semibold text-ink">
              <FiMapPin className="text-brand-600" /> Shipping information
            </h3>
            <dl className="grid grid-cols-1 gap-5 text-sm md:grid-cols-2">
              <div>
                <dt className="mb-1 flex items-center gap-1.5 text-ink-muted">
                  <FiUser /> Customer name
                </dt>
                <dd className="font-medium text-ink">{order.user?.username}</dd>
              </div>
              <div>
                <dt className="mb-1 flex items-center gap-1.5 text-ink-muted">
                  <FiMail /> Email
                </dt>
                <dd className="break-all font-medium text-ink">{order.user?.email}</dd>
              </div>
              <div className="md:col-span-2">
                <dt className="mb-1 flex items-center gap-1.5 text-ink-muted">
                  <FiMapPin /> Shipping address
                </dt>
                <dd className="font-medium text-ink">
                  {addr.address}, {addr.city} {addr.postalCode}, {addr.country}
                </dd>
              </div>
              <div>
                <dt className="mb-1 flex items-center gap-1.5 text-ink-muted">
                  <FiCreditCard /> Payment method
                </dt>
                <dd className="font-medium text-ink">{order.paymentMethod}</dd>
              </div>
              <div>
                <dt className="mb-1 text-ink-muted">Payment status</dt>
                <dd>
                  {order.isPaid ? (
                    <span className="font-medium text-emerald-700">
                      Paid on {new Date(order.paidAt).toLocaleDateString("en-IN")}
                    </span>
                  ) : (
                    <span className="font-medium text-brand-700">Not paid</span>
                  )}
                </dd>
              </div>
            </dl>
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
                <span className="font-medium text-ink">{formatINR(order.itemsPrice)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Shipping</span>
                <span className="font-medium text-ink">{formatINR(order.shippingPrice)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Tax</span>
                <span className="font-medium text-ink">{formatINR(order.taxPrice)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-4">
                <span className="text-base font-semibold text-ink">Total</span>
                <span className="text-2xl font-bold text-ink">{formatINR(order.totalPrice)}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 px-6 pb-6">
              {!order.isPaid && (
                <>
                  <p className="rounded-lg bg-brand-50 px-3 py-2 text-center text-xs font-medium text-brand-700">
                    Order cannot be processed without payment.
                  </p>
                  <button
                    type="button"
                    onClick={handlePayment}
                    disabled={startingPayment}
                    aria-busy={startingPayment}
                    className="btn-primary w-full py-3"
                  >
                    <FiCreditCard aria-hidden="true" /> Pay now
                  </button>
                </>
              )}

              {userInfo && userInfo.isAdmin && order.isPaid && !order.isDelivered && (
                <button
                  type="button"
                  className="btn w-full bg-emerald-600 py-3 text-white hover:bg-emerald-700 focus-visible:ring-emerald-500"
                  onClick={deliverHandler}
                  disabled={loadingDeliver}
                >
                  {loadingDeliver ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <FiCheck /> Mark as delivered
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {loadingDeliver && <Loader />}
    </div>
  );
};

export default Order;
