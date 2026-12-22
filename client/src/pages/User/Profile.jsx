import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { useProfileMutation } from "../../redux/api/usersApiSlice";
import { setCredentials } from "../../redux/features/auth/authSlice";
import { FiUser, FiMail, FiLock, FiShoppingBag, FiCheckCircle, FiAlertCircle, FiChevronRight } from "react-icons/fi";
import { useGetMyOrdersQuery } from "../../redux/api/orderApiSlice";
import { Link } from "react-router";
import Message from "../../components/Message";
import Loader from "../../components/Loader";
import StatusBadge from "../../components/StatusBadge";
import { formatINR } from "../../Utils/format";
import { getErrorMessage } from "../../Utils/errors";
import useDocumentTitle from "../../hooks/useDocumentTitle";

const Profile = () => {
  useDocumentTitle("My profile");
  const { userInfo } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const [updateProfile] = useProfileMutation();
  const [username, setUserName] = useState(userInfo?.username || "");
  const [email, setEmail] = useState(userInfo?.email || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { data: orders, isLoading: loadingOrders, error: errorOrders } = useGetMyOrdersQuery();

  const submitHandler = async (e) => {
    e.preventDefault();

    if (password && password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (password && !currentPassword) {
      toast.error("Enter your current password to set a new one");
      return;
    }

    setIsLoading(true);
    try {
      const res = await updateProfile({
        username,
        email,
        ...(password ? { password, currentPassword } : {}),
      }).unwrap();
      dispatch(setCredentials({ ...userInfo, ...res }));
      toast.success("Profile updated successfully");
      setPassword("");
      setConfirmPassword("");
      setCurrentPassword("");
    } catch (err) {
      toast.error(getErrorMessage(err, "Profile update failed"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      {/* Header */}
      <div className="card mb-8 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-xl font-bold text-white shadow-glow">
            {username?.[0]?.toUpperCase() || <FiUser />}
          </span>
          <div>
            <p className="eyebrow">Account</p>
            <h1 className="text-2xl font-bold text-ink">Profile settings</h1>
            <p className="text-sm text-ink-muted">Manage your account information</p>
          </div>
        </div>
        <Link to="/order-history" className="btn-primary">
          <FiShoppingBag /> My orders
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Form */}
        <div className="lg:col-span-2">
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-5 sm:px-8">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
                <FiCheckCircle className="text-brand-600" /> Update your profile
              </h2>
              <p className="mt-1 text-sm text-ink-muted">Keep your information current and secure.</p>
            </div>

            <div className="space-y-6 p-6 sm:p-8">
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="profile-name" className="label">
                    Full name
                  </label>
                  <div className="relative">
                    <FiUser className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="profile-name"
                      type="text"
                      className="input pl-10"
                      value={username}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="Enter your full name"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="profile-email" className="label">
                    Email address
                  </label>
                  <div className="relative">
                    <FiMail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="profile-email"
                      type="email"
                      className="input pl-10"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email address"
                    />
                  </div>
                </div>
              </div>

              {/* Password Section */}
              <div className="border-t border-slate-100 pt-6">
                <div className="mb-5 flex items-center gap-2">
                  <FiLock className="text-brand-600" />
                  <h3 className="font-semibold text-ink">Change password</h3>
                  <span className="text-sm text-ink-muted">(optional)</span>
                </div>

                <div className="space-y-5">
                  <div>
                    <label htmlFor="profile-current" className="label">
                      Current password
                    </label>
                    <input
                      id="profile-current"
                      type="password"
                      className="input"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter your current password"
                    />
                    <p className="mt-1.5 flex items-center gap-1 text-xs text-ink-muted">
                      <FiAlertCircle /> Required only if changing password
                    </p>
                  </div>

                  <div className="grid gap-5 md:grid-cols-2">
                    <div>
                      <label htmlFor="profile-new" className="label">
                        New password
                      </label>
                      <input
                        id="profile-new"
                        type="password"
                        className="input"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter new password"
                      />
                    </div>
                    <div>
                      <label htmlFor="profile-confirm" className="label">
                        Confirm new password
                      </label>
                      <input
                        id="profile-confirm"
                        type="password"
                        className="input"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 pt-6">
                <button type="button" onClick={submitHandler} disabled={isLoading} className="btn-primary px-6">
                  {isLoading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <FiCheckCircle /> Update profile
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Side info */}
        <div className="space-y-6">
          <div className="card border-l-4 border-l-brand-500 p-6">
            <div className="flex items-start gap-3">
              <FiAlertCircle className="mt-0.5 shrink-0 text-brand-600" />
              <div>
                <h4 className="text-sm font-semibold text-ink">Security notice</h4>
                <p className="mt-1 text-sm text-ink-muted">
                  Your password should be at least 8 characters long and include a mix of letters, numbers, and
                  special characters for optimal security.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Orders */}
      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-xl font-bold text-ink">Recent orders</h2>
          <Link to="/order-history" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            View all
          </Link>
        </div>

        {loadingOrders ? (
          <Loader />
        ) : errorOrders ? (
          <Message variant="danger">{getErrorMessage(errorOrders, "Something went wrong.")}</Message>
        ) : !orders?.length ? (
          <Message>No orders found</Message>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Date</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Delivered</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order._id}>
                      <td className="font-mono text-xs">{order._id}</td>
                      <td className="whitespace-nowrap">{order.createdAt?.substring(0, 10)}</td>
                      <td className="whitespace-nowrap font-semibold text-ink">{formatINR(order.totalPrice)}</td>
                      <td>
                        <StatusBadge ok={order.isPaid} okText="Yes" pendingText="No" />
                      </td>
                      <td>
                        <StatusBadge ok={order.isDelivered} okText="Yes" pendingText="No" />
                      </td>
                      <td className="text-right">
                        <Link
                          to={`/order/${order._id}`}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
                        >
                          View <FiChevronRight />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default Profile;
