import Message from "../../components/Message";
import Loader from "../../components/Loader";
import { Link } from "react-router-dom";
import { FiPackage, FiMonitor, FiChevronRight, FiShoppingBag } from "react-icons/fi";
import { useGetMyOrdersQuery } from "../../redux/api/orderApiSlice";
import StatusBadge from "../../components/StatusBadge";
import ProductImage from "../../components/ProductImage";
import { formatINR } from "../../Utils/format";
import { getErrorMessage } from "../../Utils/errors";
import useDocumentTitle from "../../hooks/useDocumentTitle";

const THUMB_IMAGE_WIDTHS = [96, 192];

const UserOrder = () => {
  useDocumentTitle("My orders");
  const { data: orders, isLoading, error } = useGetMyOrdersQuery();

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Account</p>
          <h1 className="section-title mt-1">My orders</h1>
          <p className="mt-2 text-ink-muted">Track payments and deliveries for all your purchases.</p>
        </div>
        {orders?.length > 0 && (
          <span className="badge-slate px-3 py-1 text-sm">
            <FiPackage /> {orders.length} {orders.length === 1 ? "order" : "orders"}
          </span>
        )}
      </div>

      {isLoading ? (
        <Loader />
      ) : error ? (
        <Message variant="danger">{getErrorMessage(error, "Something went wrong.")}</Message>
      ) : !orders?.length ? (
        <div className="card mx-auto max-w-lg px-6 py-16 text-center">
          <span className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-full bg-brand-50 text-brand-600">
            <FiShoppingBag size={34} />
          </span>
          <h2 className="text-2xl font-bold text-ink">No orders yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-ink-muted">When you place an order it will show up here.</p>
          <Link to="/shop" className="btn-primary mt-8 px-6 py-3">
            Start shopping
          </Link>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Order ID</th>
                    <th>Date</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Delivered</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const img = order.orderItems?.[0]?.image || order.orderItems?.[0]?.images?.[0];
                    return (
                      <tr key={order._id}>
                        <td>
                          <div className="h-14 w-14 overflow-hidden rounded-lg bg-slate-100">
                            {img ? (
                              <ProductImage
                                src={img}
                                alt={order.orderItems?.[0]?.name || "Order item"}
                                widths={THUMB_IMAGE_WIDTHS}
                                sizes="56px"
                                width={56}
                                height={56}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="grid h-full place-items-center text-slate-300">
                                <FiMonitor />
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="font-mono text-xs">{order._id}</td>
                        <td className="whitespace-nowrap">{order.createdAt?.substring(0, 10)}</td>
                        <td className="whitespace-nowrap font-semibold text-ink">{formatINR(order.totalPrice)}</td>
                        <td>
                          <StatusBadge ok={order.isPaid} />
                        </td>
                        <td>
                          <StatusBadge ok={order.isDelivered} />
                        </td>
                        <td className="text-right">
                          <Link to={`/order/${order._id}`} className="btn-secondary px-3 py-1.5 text-xs">
                            View details
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {orders.map((order) => {
              const img = order.orderItems?.[0]?.image || order.orderItems?.[0]?.images?.[0];
              return (
                <Link key={order._id} to={`/order/${order._id}`} className="card flex items-center gap-4 p-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {img ? (
                      <ProductImage
                        src={img}
                        alt={order.orderItems?.[0]?.name || "Order item"}
                        widths={THUMB_IMAGE_WIDTHS}
                        sizes="64px"
                        width={64}
                        height={64}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-slate-300">
                        <FiMonitor />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-xs text-ink-muted">#{order._id}</p>
                    <p className="mt-0.5 font-semibold text-ink">{formatINR(order.totalPrice)}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <StatusBadge ok={order.isPaid} okText="Paid" pendingText="Unpaid" />
                      <StatusBadge ok={order.isDelivered} okText="Delivered" pendingText="Processing" />
                    </div>
                  </div>
                  <FiChevronRight className="shrink-0 text-slate-400" />
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default UserOrder;
