import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  FiPhone,
  FiMail,
  FiMapPin,
  FiSearch,
  FiHeart,
  FiShoppingCart,
  FiUser,
  FiChevronDown,
  FiMenu,
  FiX,
  FiGrid,
  FiPackage,
  FiLogOut,
  FiTruck,
  FiArrowRight,
} from "react-icons/fi";
import { useLogoutMutation } from "../redux/api/usersApiSlice";
import { logout } from "../redux/features/auth/authSlice";
import { apiSlice } from "../redux/api/apiSlice";

export const BrandLogo = ({ compact = false, light = false }) => (
  <div className="flex items-center gap-3">
    <div className="relative grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-glow">
      <span className="font-display text-sm font-extrabold tracking-tight text-white">MCS</span>
    </div>
    {!compact && (
      <div className={`leading-tight ${light ? "" : "hidden min-[400px]:block"}`}>
        <p className={`font-display text-lg font-bold ${light ? "text-white" : "text-ink"}`}>Maheshwari</p>
        <p className={`text-[11px] font-medium uppercase tracking-[0.18em] ${light ? "text-slate-300" : "text-ink-muted"}`}>
          Computer Services
        </p>
      </div>
    )}
  </div>
);

const navLinks = [
  { to: "/", label: "Home", end: true },
  { to: "/shop", label: "Shop" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

const IconLink = ({ to, label, count, children }) => (
  <Link
    to={to}
    aria-label={count > 0 ? `${label} (${count})` : label}
    className="relative grid h-10 w-10 place-items-center rounded-xl text-ink-soft transition hover:bg-slate-100 hover:text-brand-600"
  >
    {children}
    {count > 0 && (
      <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
        {count > 99 ? "99+" : count}
      </span>
    )}
  </Link>
);

const MainHeader = () => {
  const { userInfo } = useSelector((s) => s.auth);
  const { cartItems } = useSelector((s) => s.cart);
  const favorites = useSelector((s) => s.favorites) || [];
  const cartCount = cartItems.reduce((a, c) => a + Number(c.qty || 0), 0);

  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef(null);

  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const [logoutApiCall] = useLogoutMutation();

  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const submitSearch = (e) => {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
  };

  const logoutHandler = async () => {
    try {
      await logoutApiCall().unwrap();
    } catch {
      // The server session may already be gone: sign out locally either way.
    }
    dispatch(logout());
    // Drop cached API data (orders, profile, admin lists) so the next user never sees it
    dispatch(apiSlice.util.resetApiState());
    navigate("/login");
  };

  const renderSearch = (className = "") => (
    <form onSubmit={submitSearch} className={`relative ${className}`}>
      <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        aria-label="Search products"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search laptops, brands, processors…"
        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-12 text-sm placeholder-slate-400 transition focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
      />
      <button type="submit" aria-label="Search" className="btn-primary absolute right-1 top-1/2 -translate-y-1/2 px-2.5 py-1.5">
        <FiArrowRight />
      </button>
    </form>
  );

  return (
    <header className="sticky top-0 z-40">
      {/* Info strip */}
      <div className="hidden bg-ink text-slate-300 md:block">
        <div className="container-page flex h-9 items-center justify-between text-xs">
          <div className="flex items-center gap-6">
            <a href="tel:9414173244" className="flex items-center gap-1.5 hover:text-white">
              <FiPhone className="text-brand-400" /> 94141 73244
            </a>
            <a href="mailto:maheshwaricmp@gmail.com" className="flex items-center gap-1.5 hover:text-white">
              <FiMail className="text-brand-400" /> maheshwaricmp@gmail.com
            </a>
          </div>
          <div className="flex items-center gap-6">
            <a
              href="https://www.google.com/maps?q=Rajsamand,+Rajasthan"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 hover:text-white"
            >
              <FiMapPin className="text-brand-400" /> Kankroli, Rajsamand
            </a>
            <span className="flex items-center gap-1.5 font-medium text-white">
              <FiTruck className="text-brand-400" /> Free delivery available
            </span>
          </div>
        </div>
      </div>

      {/* Main bar */}
      <div className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="container-page flex h-[72px] items-center gap-3 lg:gap-6">
          <button
            className="grid h-10 w-10 place-items-center rounded-xl text-ink-soft hover:bg-slate-100 lg:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <FiX size={20} /> : <FiMenu size={20} />}
          </button>

          <Link to="/" className="shrink-0">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {navLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive ? "bg-brand-50 text-brand-700" : "text-ink-soft hover:bg-slate-100 hover:text-ink"
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          {renderSearch("ml-auto hidden max-w-md flex-1 md:block")}

          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <IconLink to="/favorite" label="Favorites" count={favorites.length}>
              <FiHeart size={19} />
            </IconLink>
            <IconLink to="/cart" label="Cart" count={cartCount}>
              <FiShoppingCart size={19} />
            </IconLink>

            {userInfo ? (
              <div className="relative ml-1" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label={userInfo.username ? `Account menu: ${userInfo.username}` : "Account menu"}
                  aria-expanded={menuOpen}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 py-1.5 pl-1.5 pr-2.5 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">
                    {userInfo.username?.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[110px] truncate text-sm font-semibold text-ink sm:block">
                    {userInfo.username}
                  </span>
                  <FiChevronDown className={`text-slate-400 transition ${menuOpen ? "rotate-180" : ""}`} />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-60 animate-fade-up overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lift">
                    <div className="px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-ink">{userInfo.username}</p>
                      <p className="truncate text-xs text-ink-muted">{userInfo.email}</p>
                    </div>
                    <div className="my-1 h-px bg-slate-100" />
                    {userInfo.isAdmin && (
                      <Link to="/admin/dashboard" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                        <FiGrid /> Admin Panel
                      </Link>
                    )}
                    <Link to="/profile" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-slate-50">
                      <FiUser /> My Profile
                    </Link>
                    <Link to="/order-history" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-slate-50">
                      <FiPackage /> My Orders
                    </Link>
                    <div className="my-1 h-px bg-slate-100" />
                    <button
                      onClick={logoutHandler}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-ink-soft hover:bg-slate-50 hover:text-brand-700"
                    >
                      <FiLogOut /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="ml-1 flex items-center gap-2">
                <Link to="/login" className="btn-ghost hidden whitespace-nowrap xl:inline-flex">
                  Login
                </Link>
                <Link to="/register" className="btn-primary whitespace-nowrap">
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile panel */}
        {mobileOpen && (
          <div className="animate-fade-up border-t border-slate-100 bg-white lg:hidden">
            <div className="container-page space-y-3 py-4">
              {renderSearch("md:hidden")}
              <nav className="grid grid-cols-2 gap-2">
                {navLinks.map((l) => (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.end}
                    className={({ isActive }) =>
                      `rounded-xl px-3 py-2.5 text-sm font-semibold ${
                        isActive ? "bg-brand-50 text-brand-700" : "bg-slate-50 text-ink-soft"
                      }`
                    }
                  >
                    {l.label}
                  </NavLink>
                ))}
              </nav>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default MainHeader;
