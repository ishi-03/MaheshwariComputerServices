import { lazy, Suspense, useEffect } from "react";
import { Link } from "react-router-dom";
import { FiTrendingUp, FiUsers, FiShoppingBag, FiArrowRight, FiPlus, FiUploadCloud, FiBarChart2 } from "react-icons/fi";
import { useGetUsersQuery } from "../../redux/api/usersApiSlice";
import {
  useGetTotalOrdersQuery,
  useGetTotalSalesByDateQuery,
  useGetTotalSalesQuery,
} from "../../redux/api/orderApiSlice";

import OrderList from "./OrderList";
import Loader from "../../components/Loader";
import useDocumentTitle from "../../hooks/useDocumentTitle";

// ApexCharts lives in its own chunk: the KPI cards and orders render without waiting for it,
// and the download starts as soon as the dashboard mounts (in parallel with the sales request).
const loadSalesChart = () => import("./SalesChart");
const SalesChart = lazy(loadSalesChart);

const chartPlaceholder = (
  <div className="grid h-[340px] place-items-center">
    <Loader label="Loading chart…" />
  </div>
);

const KpiCard = ({ icon: Icon, label, loading, value, tone, className = "" }) => (
  <div className={`card p-5 ${className}`}>
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
        {loading ? (
          <div className="mt-3 h-8 w-28 animate-pulse rounded-lg bg-slate-100" />
        ) : (
          <p className="mt-2 truncate font-display text-2xl font-bold text-ink 2xl:text-3xl" title={value}>
            {value}
          </p>
        )}
      </div>
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon size={22} aria-hidden="true" />
      </span>
    </div>
  </div>
);

const AdminDashboard = () => {
  useDocumentTitle("Admin dashboard");

  const { data: sales, isLoading: loadingSales } = useGetTotalSalesQuery();
  const { data: customers, isLoading: loadingCustomers } = useGetUsersQuery();
  const { data: orders, isLoading: loadingOrders } = useGetTotalOrdersQuery();
  const { data: salesDetail, isLoading: loadingChart } = useGetTotalSalesByDateQuery();

  useEffect(() => {
    loadSalesChart().catch(() => {}); // prefetch only; a failure surfaces when the chart renders
  }, []);

  const hasChartData = salesDetail && salesDetail.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="section-title mt-1">Dashboard</h1>
          <p className="mt-1 text-sm text-ink-muted">Your store&apos;s sales, customers and latest orders at a glance.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/import" className="btn-secondary">
            <FiUploadCloud /> Import Excel
          </Link>
          <Link to="/admin/productlist" className="btn-primary">
            <FiPlus /> Add product
          </Link>
        </div>
      </div>

      {/* KPIs */}
      {/* Sales gets a full row until there is room for three cards, so large amounts are not cut off */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          className="sm:col-span-2 xl:col-span-1"
          icon={FiTrendingUp}
          label="Total sales"
          loading={loadingSales}
          value={`₹${(sales?.totalSales || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          tone="bg-brand-50 text-brand-600"
        />
        <KpiCard
          icon={FiUsers}
          label="Customers"
          loading={loadingCustomers}
          value={(customers?.length || 0).toLocaleString("en-IN")}
          tone="bg-emerald-50 text-emerald-600"
        />
        <KpiCard
          icon={FiShoppingBag}
          label="Orders"
          loading={loadingOrders}
          value={(orders?.totalOrders || 0).toLocaleString("en-IN")}
          tone="bg-amber-50 text-amber-600"
        />
      </div>

      {/* Chart */}
      <div className="card p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink">Sales performance</h2>
            <p className="text-xs text-ink-muted">Revenue by day (₹)</p>
          </div>
        </div>
        {loadingChart ? (
          chartPlaceholder
        ) : hasChartData ? (
          <Suspense fallback={chartPlaceholder}>
            <SalesChart salesDetail={salesDetail} />
          </Suspense>
        ) : (
          <div className="grid h-72 place-items-center text-center">
            <div>
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                <FiBarChart2 size={24} aria-hidden="true" />
              </span>
              <p className="mt-3 font-semibold text-ink">No sales yet</p>
              <p className="mt-1 text-sm text-ink-muted">Paid orders will be charted here.</p>
            </div>
          </div>
        )}
      </div>

      {/* Recent orders */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-ink">Recent orders</h2>
            <p className="text-xs text-ink-muted">Manage and track your latest orders</p>
          </div>
          <Link to="/admin/orderlist" className="btn-ghost text-brand-600">
            View all <FiArrowRight />
          </Link>
        </div>
        <OrderList embedded />
      </div>
    </div>
  );
};

export default AdminDashboard;
