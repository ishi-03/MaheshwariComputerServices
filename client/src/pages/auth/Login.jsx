import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { FiMail, FiLock, FiLogIn, FiShield, FiTruck, FiAward } from "react-icons/fi";
import { setCredentials } from "../../redux/features/auth/authSlice";
import { toast } from "react-toastify";
import { useLoginMutation } from "../../redux/api/usersApiSlice";
import Loader from "../../components/Loader";
import { getErrorMessage } from "../../Utils/errors";
import useDocumentTitle from "../../hooks/useDocumentTitle";

const AUTH_PERKS = [
  { icon: FiAward, text: "Quality-checked refurbished laptops" },
  { icon: FiShield, text: "Warranty on every device" },
  { icon: FiTruck, text: "Fast, safe delivery across India" },
];

export const AuthAside = ({ title, subtitle }) => (
  <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-800 p-10 text-white lg:flex lg:flex-col lg:justify-between">
    <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
    <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-black/10 blur-2xl" />
    <div className="relative">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-100">
        Maheshwari Computer Services
      </p>
      <h2 className="mt-4 font-display text-3xl font-bold leading-tight">{title}</h2>
      <p className="mt-3 max-w-sm text-sm text-brand-100">{subtitle}</p>
    </div>
    <ul className="relative space-y-4 text-sm">
      {AUTH_PERKS.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20">
            <Icon />
          </span>
          {text}
        </li>
      ))}
    </ul>
  </div>
);

const Login = () => {
  useDocumentTitle("Sign in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [login, { isLoading }] = useLoginMutation();

  const { userInfo } = useSelector((state) => state.auth);

  const { search } = useLocation();
  const sp = new URLSearchParams(search);
  const redirect = sp.get("redirect") || "/";

  useEffect(() => {
    if (userInfo) {
      navigate(redirect);
    }
  }, [navigate, redirect, userInfo]);

  const submitHandler = async (e) => {
    e.preventDefault();
    try {
      const res = await login({ email, password }).unwrap();
      dispatch(setCredentials({ ...res }));
      navigate(redirect);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="container-page flex justify-center py-10 sm:py-16">
      <div className="card grid w-full max-w-4xl overflow-hidden animate-fade-up lg:grid-cols-2">
        <AuthAside
          title="Welcome back."
          subtitle="Sign in to track your orders, manage your cart and check out faster."
        />

        <div className="p-6 sm:p-10">
          <div className="mb-8">
            <span className="mb-4 inline-grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
              <FiLogIn size={22} />
            </span>
            <p className="eyebrow">Account</p>
            <h1 className="section-title mt-1">Sign in</h1>
            <p className="mt-2 text-sm text-ink-muted">Welcome back! Please sign in to your account.</p>
          </div>

          <form onSubmit={submitHandler} className="space-y-5">
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <div className="relative">
                <FiMail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  id="email"
                  className="input pl-10"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="label">
                  Password
                </label>
                <span className="mb-1.5 cursor-pointer text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline">
                  Forgot password?
                </span>
              </div>
              <div className="relative">
                <FiLock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  id="password"
                  className="input pl-10"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button disabled={isLoading} type="submit" className="btn-primary w-full py-3">
              {isLoading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Signing in...
                </>
              ) : (
                <>
                  <FiLogIn /> Sign in
                </>
              )}
            </button>

            {isLoading && <Loader />}
          </form>

          <p className="mt-8 border-t border-slate-100 pt-6 text-center text-sm text-ink-muted">
            Don&apos;t have an account?{" "}
            <Link
              to={redirect ? `/register?redirect=${redirect}` : "/register"}
              className="font-semibold text-brand-600 hover:text-brand-700 hover:underline"
            >
              Register for free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
