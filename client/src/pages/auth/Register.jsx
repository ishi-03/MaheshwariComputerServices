import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { FiUser, FiMail, FiLock, FiUserPlus } from "react-icons/fi";
import Loader from "../../components/Loader";
import { setCredentials } from "../../redux/features/auth/authSlice";
import { toast } from "react-toastify";
import { useRegisterMutation } from "../../redux/api/usersApiSlice";
import { AuthAside } from "./Login";
import { getErrorMessage } from "../../Utils/errors";
import useDocumentTitle from "../../hooks/useDocumentTitle";

const Field = ({ id, label, icon: Icon, ...props }) => (
  <div>
    <label htmlFor={id} className="label">
      {label}
    </label>
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input id={id} className="input pl-10" {...props} />
    </div>
  </div>
);

const Register = () => {
  useDocumentTitle("Create account");
  const [username, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [register, { isLoading }] = useRegisterMutation();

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
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
    } else {
      try {
        const res = await register({ username, email, password }).unwrap();
        dispatch(setCredentials({ ...res }));
        navigate(redirect);
        toast.success("User successfully registered");
      } catch (err) {
        toast.error(getErrorMessage(err, "Registration failed"));
      }
    }
  };

  return (
    <div className="container-page flex justify-center py-10 sm:py-16">
      <div className="card grid w-full max-w-4xl overflow-hidden animate-fade-up lg:grid-cols-2">
        <AuthAside
          title="Create your account."
          subtitle="Join us to shop certified refurbished laptops at honest prices."
        />

        <div className="p-6 sm:p-10">
          <div className="mb-8">
            <span className="mb-4 inline-grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
              <FiUserPlus size={22} />
            </span>
            <p className="eyebrow">Get started</p>
            <h1 className="section-title mt-1">Register</h1>
            <p className="mt-2 text-sm text-ink-muted">Create your account to get started.</p>
          </div>

          <form onSubmit={submitHandler} className="space-y-4">
            <Field
              id="name"
              label="Name"
              icon={FiUser}
              type="text"
              placeholder="Your full name"
              value={username}
              onChange={(e) => setName(e.target.value)}
            />
            <Field
              id="email"
              label="Email"
              icon={FiMail}
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="password"
                label="Password"
                icon={FiLock}
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Field
                id="confirmPassword"
                label="Confirm password"
                icon={FiLock}
                type="password"
                placeholder="Repeat password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <button disabled={isLoading} type="submit" className="btn-primary mt-2 w-full py-3">
              {isLoading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Registering...
                </>
              ) : (
                <>
                  <FiUserPlus /> Create account
                </>
              )}
            </button>

            {isLoading && <Loader />}
          </form>

          <p className="mt-6 text-center text-xs leading-relaxed text-ink-muted">
            By creating an account, you agree to our{" "}
            <span className="cursor-pointer text-brand-600 hover:text-brand-700">Terms of Service</span> and{" "}
            <span className="cursor-pointer text-brand-600 hover:text-brand-700">Privacy Policy</span>
          </p>

          <p className="mt-6 border-t border-slate-100 pt-6 text-center text-sm text-ink-muted">
            Already have an account?{" "}
            <Link
              to={redirect ? `/login?redirect=${redirect}` : "/login"}
              className="font-semibold text-brand-600 hover:text-brand-700 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
