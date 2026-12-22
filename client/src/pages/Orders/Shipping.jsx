import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  saveShippingAddress,
  savePaymentMethod,
} from "../../redux/features/cart/cartSlice";
import ProgressSteps from "../../components/ProgressSteps";
import { FiTruck, FiLock, FiMapPin, FiArrowRight, FiCheck, FiHeadphones } from "react-icons/fi";
import useDocumentTitle from "../../hooks/useDocumentTitle";

const SHIPPING_BENEFITS = [
  "Free shipping",
  "Express delivery available",
  "Package tracking included",
  "Safe and secure delivery",
];

const Shipping = () => {
  useDocumentTitle("Shipping");
  const cart = useSelector((state) => state.cart);
  const { shippingAddress } = cart;

  const [address, setAddress] = useState(shippingAddress.address || "");
  const [city, setCity] = useState(shippingAddress.city || "");
  const [postalCode, setPostalCode] = useState(shippingAddress.postalCode || "");
  const [country, setCountry] = useState(shippingAddress.country || "");
  const [isLoading, setIsLoading] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const submitHandler = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    // Simulate a brief loading state for better UX
    setTimeout(() => {
      dispatch(saveShippingAddress({ address, city, postalCode, country }));
      dispatch(savePaymentMethod("Razorpay"));
      navigate("/placeorder");
      setIsLoading(false);
    }, 500);
  };

  // Redirect back if address is not already saved
  useEffect(() => {
    if (!shippingAddress.address) {
      navigate("/shipping");
    }
  }, [navigate, shippingAddress]);

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-8">
        <ProgressSteps step1 step2 />
      </div>

      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <p className="eyebrow">Checkout</p>
          <h1 className="section-title mt-1">Shipping information</h1>
          <p className="mt-2 text-ink-muted">Please provide your shipping details to continue with your order.</p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Shipping Form */}
          <div className="lg:col-span-8">
            <div className="card p-6 sm:p-8 animate-fade-up">
              <div className="mb-6 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <FiMapPin />
                </span>
                <h2 className="text-lg font-semibold text-ink">Delivery address</h2>
              </div>

              <form onSubmit={submitHandler} className="space-y-5">
                <div>
                  <label htmlFor="address" className="label">
                    Street address <span className="text-brand-600">*</span>
                  </label>
                  <input
                    id="address"
                    type="text"
                    className="input"
                    placeholder="House no., street, area"
                    value={address}
                    required
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="city" className="label">
                      City <span className="text-brand-600">*</span>
                    </label>
                    <input
                      id="city"
                      type="text"
                      className="input"
                      placeholder="Enter your city"
                      value={city}
                      required
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>

                  <div>
                    <label htmlFor="postalCode" className="label">
                      Postal code <span className="text-brand-600">*</span>
                    </label>
                    <input
                      id="postalCode"
                      type="text"
                      className="input"
                      placeholder="e.g. 400001"
                      value={postalCode}
                      required
                      onChange={(e) => setPostalCode(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="country" className="label">
                    Country <span className="text-brand-600">*</span>
                  </label>
                  <input
                    id="country"
                    type="text"
                    className="input"
                    placeholder="Enter your country"
                    value={country}
                    required
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>

                <div className="pt-2">
                  <button type="submit" disabled={isLoading} className="btn-primary w-full py-3">
                    {isLoading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Processing...
                      </>
                    ) : (
                      <>
                        Continue to payment <FiArrowRight />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-4">
            <div className="card sticky top-24 space-y-6 p-6">
              <div className="rounded-xl border border-brand-100 bg-brand-50 p-4">
                <div className="mb-1.5 flex items-center gap-2 font-semibold text-brand-800">
                  <FiLock /> Secure payment
                </div>
                <p className="text-sm text-brand-700">
                  Payment will be processed securely using <strong>Razorpay</strong> at the next step.
                </p>
              </div>

              <div>
                <h4 className="mb-3 flex items-center gap-2 font-semibold text-ink">
                  <FiTruck className="text-brand-600" /> Shipping benefits
                </h4>
                <ul className="space-y-2 text-sm text-ink-soft">
                  {SHIPPING_BENEFITS.map((t) => (
                    <li key={t} className="flex items-center gap-2">
                      <FiCheck className="text-emerald-600" /> {t}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-slate-100 pt-6">
                <h4 className="mb-1 flex items-center gap-2 font-semibold text-ink">
                  <FiHeadphones className="text-brand-600" /> Need help?
                </h4>
                <p className="text-sm text-ink-muted">
                  Contact our customer support for any shipping-related questions.
                </p>
                <button className="mt-2 text-sm font-semibold text-brand-600 transition hover:text-brand-700">
                  Contact support →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Shipping;
