import { useMemo, useState } from "react";
import {
  FiSearch,
  FiPackage,
  FiClock,
  FiCreditCard,
  FiTruck,
  FiEye,
  FiPlus,
  FiX,
  FiSave,
  FiChevronLeft,
  FiChevronRight,
  FiCheckCircle,
  FiImage,
} from "react-icons/fi";
import Message from "../../components/Message";
import Loader from "../../components/Loader";
import ProductImage from "../../components/ProductImage";
import { Link } from "react-router-dom";
import { useGetOrdersQuery, useUpdateTrackingInfoMutation } from "../../redux/api/orderApiSlice";
import { toast } from "react-toastify";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { getErrorMessage } from "../../Utils/errors";
import { formatINR } from "../../Utils/format";

const ORDERS_PER_PAGE = 5;
const THUMB_WIDTHS = [96]; // 48px thumbnail at 2x

const STAT_TONES = {
  slate: "bg-slate-100 text-ink-soft",
  red: "bg-brand-50 text-brand-600",
  amber: "bg-amber-50 text-amber-600",
  green: "bg-emerald-50 text-emerald-600",
};

const TRACKING_FIELDS = [
  ["courier", "Courier service", "text", "e.g. Delhivery, BlueDart"],
  ["awb", "AWB number", "text", "Tracking / AWB number"],
  ["invoiceUrl", "Invoice URL", "url", "https://…"],
  ["trackingUrl", "Tracking URL", "url", "https://…"],
];

const DATE_FORMAT = { year: "numeric", month: "short", day: "numeric" };
const formatDate = (dateString) => new Date(dateString).toLocaleDateString("en-IN", DATE_FORMAT);

const StatCard = ({ icon: Icon, label, value, hint, tone = "slate" }) => {
  return (
    <div className="card flex items-center gap-4 p-4">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${STAT_TONES[tone]}`}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xl font-bold text-ink">{value}</p>
        <p className="text-xs text-ink-muted">
          {label}
          {hint && <span className="text-ink-muted/80"> · {hint}</span>}
        </p>
      </div>
    </div>
  );
};

const OrderList = ({ embedded = false }) => {
  // Embedded in the dashboard: leave the dashboard's title alone
  useDocumentTitle(embedded ? null : "Orders");

  const { data: orders, isLoading, error } = useGetOrdersQuery();
  const [updateTrackingInfo] = useUpdateTrackingInfoMutation();

  const [filter, setFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [visibleTrackingForm, setVisibleTrackingForm] = useState(null);
  const [trackingInputs, setTrackingInputs] = useState({});

  // Newest first. Sorted once per data change, not on every keystroke (sort is stable, so
  // filtering the sorted list gives the same order as sorting the filtered list).
  const sortedOrders = useMemo(
    () => (orders ? [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) : []),
    [orders]
  );

  // Filter Orders (not re-run while typing in the tracking form)
  const filteredOrders = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return sortedOrders.filter((order) => {
      const matchesSearch =
        (order.user?.username || "").toLowerCase().includes(q) || order._id.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (filter === "All") return true;
      if (filter === "Paid") return order.isPaid;
      if (filter === "Unpaid") return !order.isPaid;
      if (filter === "Delivered") return order.isDelivered;
      if (filter === "Not Delivered") return !order.isDelivered;
      return true;
    });
  }, [sortedOrders, searchTerm, filter]);

  // Pagination Logic
  const indexOfLastOrder = currentPage * ORDERS_PER_PAGE;
  const indexOfFirstOrder = indexOfLastOrder - ORDERS_PER_PAGE;
  const currentOrders = filteredOrders.slice(indexOfFirstOrder, indexOfLastOrder);
  const totalPages = Math.ceil(filteredOrders.length / ORDERS_PER_PAGE);

  const handlePageChange = (pageNum) => setCurrentPage(pageNum);
  const handleNextPage = () => currentPage < totalPages && setCurrentPage((prev) => prev + 1);
  const handlePrevPage = () => currentPage > 1 && setCurrentPage((prev) => prev - 1);

  // Tracking Change Handler
  const handleTrackingChange = (orderId, field, value) => {
    setTrackingInputs((prev) => ({
      ...prev,
      [orderId]: {
        ...prev[orderId],
        [field]: value,
      },
    }));
  };

  // Update Tracking Info
  const handleTrackingUpdate = async (orderId) => {
    const { awb, courier, invoiceUrl, trackingUrl } = trackingInputs[orderId] || {};
    try {
      await updateTrackingInfo({
        orderId,
        trackingData: { awb, courier, invoiceUrl, trackingUrl },
      }).unwrap();
      toast.success("Tracking info updated!");
      setVisibleTrackingForm(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update tracking info"));
    }
  };

  // Stats calculation
  const stats = useMemo(() => {
    const list = orders || [];
    const delivered = list.filter((o) => o.isDelivered).length;
    return {
      total: list.length,
      paid: list.filter((o) => o.isPaid).length,
      delivered,
      pending: list.length - delivered,
    };
  }, [orders]);

  if (isLoading) {
    return <Loader label="Loading orders…" />;
  }

  if (error) {
    return <Message variant="danger">{getErrorMessage(error, "Could not load orders.")}</Message>;
  }

  const trackingOrder = visibleTrackingForm && orders?.find((o) => o._id === visibleTrackingForm);

  return (
    <div className="space-y-6">
      {!embedded && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Sales</p>
              <h1 className="section-title mt-1">Orders</h1>
              <p className="mt-1 text-sm text-ink-muted">Track payments, deliveries and shipping details.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard icon={FiPackage} label="Total orders" value={stats.total} tone="red" />
            <StatCard
              icon={FiCreditCard}
              label="Paid"
              value={stats.paid}
              hint={`${stats.total > 0 ? Math.round((stats.paid / stats.total) * 100) : 0}%`}
              tone="green"
            />
            <StatCard icon={FiTruck} label="Delivered" value={stats.delivered} />
            <StatCard icon={FiClock} label="Pending delivery" value={stats.pending} tone="amber" />
          </div>
        </>
      )}

      <div className={embedded ? "" : "card overflow-hidden"}>
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search by customer name or order ID..."
              aria-label="Search orders"
              className="input pl-10"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1); // a later page may no longer exist for the new results
              }}
            />
          </div>
          <select
            aria-label="Filter orders"
            className="input w-auto min-w-[180px]"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="All">All orders</option>
            <option value="Paid">Paid</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Delivered">Delivered</option>
            <option value="Not Delivered">Pending delivery</option>
          </select>
        </div>

        {currentOrders.length === 0 ? (
          <div className="p-12 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
              <FiPackage size={24} />
            </span>
            <p className="mt-4 font-semibold text-ink">{orders?.length ? "No orders match" : "No orders yet"}</p>
            <p className="mt-1 text-sm text-ink-muted">
              {orders?.length ? "Try a different search or filter." : "New orders will show up here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-base [&_td]:px-3 [&_th]:px-3">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Date</th>
                  <th scope="col" className="text-right">Total</th>
                  <th scope="col">Payment</th>
                  <th scope="col">Delivery</th>
                  <th scope="col" className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentOrders.map((order) => (
                  <tr key={order._id} className={visibleTrackingForm === order._id ? "bg-brand-50/40" : ""}>
                    <td>
                      <div className="flex items-center gap-3">
                        {order.orderItems?.[0]?.image ? (
                          <ProductImage
                            src={order.orderItems[0].image}
                            widths={THUMB_WIDTHS}
                            sizes="48px"
                            width={48}
                            height={48}
                            className="h-12 w-12 rounded-lg object-cover ring-1 ring-slate-200"
                            alt={order.orderItems[0].name || ""}
                          />
                        ) : (
                          <span className="grid h-12 w-12 place-items-center rounded-lg bg-slate-100 text-slate-400">
                            <FiImage />
                          </span>
                        )}
                        <div>
                          <p className="whitespace-nowrap font-mono text-xs font-semibold text-ink">
                            #{order._id.substring(order._id.length - 8).toUpperCase()}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {order.orderItems?.length || 0} item{order.orderItems?.length === 1 ? "" : "s"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                          {order.user?.username?.charAt(0).toUpperCase() || "?"}
                        </span>
                        <span className="whitespace-nowrap font-medium text-ink">{order.user?.username || "N/A"}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">{formatDate(order.createdAt)}</td>
                    <td className="whitespace-nowrap text-right font-semibold text-ink">{formatINR(order.totalPrice)}</td>
                    <td className="whitespace-nowrap">
                      {order.isPaid ? (
                        <span className="badge-green">
                          <FiCheckCircle size={12} /> Paid
                        </span>
                      ) : (
                        <span className="badge-red">
                          <FiX size={12} /> Unpaid
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {order.isDelivered ? (
                        <span className="badge-green">
                          <FiTruck size={12} /> Delivered
                        </span>
                      ) : (
                        <span className="badge-amber">
                          <FiClock size={12} /> Pending
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Link to={`/order/${order._id}`} className="btn-secondary px-3 py-1.5 text-xs">
                          <FiEye /> Details
                        </Link>
                        {!order.isDelivered && (
                          <button
                            className={`px-3 py-1.5 text-xs ${
                              visibleTrackingForm === order._id ? "btn-secondary" : "btn-dark"
                            }`}
                            onClick={() =>
                              setVisibleTrackingForm((prev) => (prev === order._id ? null : order._id))
                            }
                          >
                            {visibleTrackingForm === order._id ? (
                              <>
                                <FiX /> Cancel
                              </>
                            ) : (
                              <>
                                <FiPlus /> Tracking
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tracking form */}
        {visibleTrackingForm && (
          <div className="border-t border-slate-100 bg-slate-50/60 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <FiTruck />
                </span>
                <div>
                  <h3 className="font-semibold text-ink">Add tracking information</h3>
                  <p className="text-xs text-ink-muted">
                    Order #{visibleTrackingForm.substring(visibleTrackingForm.length - 8).toUpperCase()}
                    {trackingOrder?.user?.username ? ` · ${trackingOrder.user.username}` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVisibleTrackingForm(null)}
                className="btn-ghost px-2.5 py-2"
                aria-label="Close tracking form"
              >
                <FiX aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {TRACKING_FIELDS.map(([field, label, type, placeholder]) => (
                <div key={field}>
                  <label htmlFor={`tracking-${field}`} className="label">
                    {label}
                  </label>
                  <input
                    id={`tracking-${field}`}
                    type={type}
                    placeholder={placeholder}
                    className="input"
                    value={trackingInputs[visibleTrackingForm]?.[field] || ""}
                    onChange={(e) => handleTrackingChange(visibleTrackingForm, field, e.target.value)}
                  />
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end">
              <button className="btn-primary" onClick={() => handleTrackingUpdate(visibleTrackingForm)}>
                <FiSave /> Save tracking info
              </button>
            </div>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
            <p className="text-sm text-ink-muted">
              Showing <span className="font-semibold text-ink">{indexOfFirstOrder + 1}</span>–
              <span className="font-semibold text-ink">{Math.min(indexOfLastOrder, filteredOrders.length)}</span> of{" "}
              <span className="font-semibold text-ink">{filteredOrders.length}</span>
            </p>
            <nav className="flex items-center gap-1" aria-label="Pagination">
              <button
                onClick={handlePrevPage}
                disabled={currentPage === 1}
                className="btn-secondary px-2.5 py-1.5"
                aria-label="Previous page"
              >
                <FiChevronLeft />
              </button>
              {[...Array(totalPages)].map((_, idx) => (
                <button
                  key={idx}
                  aria-label={`Page ${idx + 1}`}
                  aria-current={currentPage === idx + 1 ? "page" : undefined}
                  onClick={() => handlePageChange(idx + 1)}
                  className={`h-9 min-w-[36px] rounded-xl px-2 text-sm font-semibold transition ${
                    currentPage === idx + 1 ? "bg-ink text-white" : "text-ink-soft hover:bg-slate-100"
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
              <button
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                className="btn-secondary px-2.5 py-1.5"
                aria-label="Next page"
              >
                <FiChevronRight />
              </button>
            </nav>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderList;
