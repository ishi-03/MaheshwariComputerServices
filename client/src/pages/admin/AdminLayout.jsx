import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import PageLoader from "../../components/PageLoader";
import {
  FiGrid,
  FiBox,
  FiPlusSquare,
  FiUploadCloud,
  FiTag,
  FiShoppingBag,
  FiUsers,
  FiRefreshCw,
} from "react-icons/fi";

const links = [
  { to: "/admin/dashboard", label: "Dashboard", icon: FiGrid },
  { to: "/admin/allproductslist", label: "Inventory", icon: FiBox },
  { to: "/admin/productlist", label: "Add product", icon: FiPlusSquare, end: true },
  { to: "/admin/import", label: "Import from Excel", icon: FiUploadCloud },
  { to: "/admin/categorylist", label: "Categories", icon: FiTag },
  { to: "/admin/orderlist", label: "Orders", icon: FiShoppingBag },
  { to: "/admin/userlist", label: "Customers", icon: FiUsers },
  { to: "/admin/restock-history", label: "Restock history", icon: FiRefreshCw },
];

const AdminLayout = () => (
  <div className="container-page py-6 lg:py-8">
    <div className="lg:grid lg:grid-cols-[230px_1fr] lg:gap-8">
      <aside className="mb-6 lg:mb-0">
        <div className="lg:sticky lg:top-28">
          <p className="mb-3 hidden px-3 text-xs font-semibold uppercase tracking-wider text-ink-muted lg:block">
            Admin panel
          </p>
          <nav aria-label="Admin navigation" className="scroll-thin -mx-4 flex gap-1 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-ink text-white shadow-sm"
                      : "text-ink-soft hover:bg-white hover:text-ink hover:shadow-sm"
                  }`
                }
              >
                <Icon className="shrink-0" size={17} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>

      <section className="min-w-0">
        {/* Admin pages load lazily; the sidebar stays put while a page downloads */}
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </section>
    </div>
  </div>
);

export default AdminLayout;
