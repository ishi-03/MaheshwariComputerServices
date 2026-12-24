import { useState } from "react";
import { Link } from "react-router-dom";
import { FiEdit3, FiMessageSquare, FiGrid, FiLogIn, FiSend } from "react-icons/fi";
import Ratings from "./Ratings";
import { useGetTopProductsQuery } from "../../redux/api/productApiSlice";
import ProductCard from "./ProductCard";
import Loader from "../../components/Loader";

// Related products: 1 / 2 (sm) / 4 (lg) columns inside a padded card
const RELATED_IMAGE_SIZES = "(min-width: 1280px) 280px, (min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw";

const ProductTabs = ({
  loadingProductReview,
  userInfo,
  submitHandler,
  rating,
  setRating,
  comment,
  setComment,
  product,
}) => {
  const { data, isLoading } = useGetTopProductsQuery();

  const [activeTab, setActiveTab] = useState(1);

  if (isLoading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <Loader />
      </div>
    );
  }

  const handleTabClick = (tabNumber) => {
    setActiveTab(tabNumber);
  };

  const tabs = [
    { id: 1, label: "Write a review", icon: FiEdit3 },
    { id: 2, label: `Reviews (${product.reviews?.length || 0})`, icon: FiMessageSquare },
    { id: 3, label: "Related products", icon: FiGrid },
  ];

  return (
    <div>
      {/* Tab Navigation */}
      <nav
        className="scroll-thin mb-6 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1"
        aria-label="Tabs"
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => handleTabClick(id)}
            aria-pressed={activeTab === id}
            className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === id ? "bg-white text-brand-600 shadow-sm" : "text-ink-muted hover:text-ink"
            }`}
          >
            <Icon /> {label}
          </button>
        ))}
      </nav>

      {/* Tab Content */}
      <div className="min-h-[300px]">
        {/* Write Review Tab */}
        {activeTab === 1 && (
          <div className="max-w-2xl animate-fade-up">
            {userInfo ? (
              <div>
                <h3 className="text-lg font-semibold text-ink">Share your experience</h3>
                <p className="mt-1 text-sm text-ink-muted">Help other buyers decide with an honest review.</p>
                <form onSubmit={submitHandler} className="mt-6 space-y-5">
                  <div>
                    <label htmlFor="rating" className="label">
                      Rating
                    </label>
                    <select
                      id="rating"
                      required
                      value={rating}
                      onChange={(e) => setRating(e.target.value)}
                      className="input"
                    >
                      <option value="">Select your rating</option>
                      <option value="1">1 - Inferior</option>
                      <option value="2">2 - Decent</option>
                      <option value="3">3 - Great</option>
                      <option value="4">4 - Excellent</option>
                      <option value="5">5 - Exceptional</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="comment" className="label">
                      Your review
                    </label>
                    <textarea
                      id="comment"
                      rows="4"
                      required
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Tell us about your experience with this product..."
                      className="input resize-none"
                    />
                  </div>

                  <button type="submit" disabled={loadingProductReview} className="btn-primary w-full sm:w-auto">
                    <FiSend />
                    {loadingProductReview ? "Submitting..." : "Submit review"}
                  </button>
                </form>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
                <h3 className="text-lg font-semibold text-ink">Sign in to write a review</h3>
                <p className="mt-1 text-sm text-ink-muted">Share your experience with other customers.</p>
                <Link to="/login" className="btn-primary mt-5">
                  <FiLogIn /> Sign in
                </Link>
              </div>
            )}
          </div>
        )}

        {/* All Reviews Tab */}
        {activeTab === 2 && (
          <div className="animate-fade-up">
            {!product.reviews?.length ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
                <h3 className="text-lg font-semibold text-ink">No reviews yet</h3>
                <p className="mt-1 text-sm text-ink-muted">
                  Be the first to share your experience with this product.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {product.reviews.map((review) => (
                  <div key={review._id} className="rounded-xl border border-slate-200/70 bg-white p-5">
                    <div className="mb-3 flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 font-semibold text-brand-700">
                          {review.name?.[0]?.toUpperCase() || "?"}
                        </span>
                        <div>
                          <h4 className="font-semibold text-ink">{review.name}</h4>
                          <p className="text-xs text-ink-muted">{review.createdAt?.substring(0, 10)}</p>
                        </div>
                      </div>
                      <Ratings value={review.rating} />
                    </div>
                    <p className="leading-relaxed text-ink-soft">{review.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Related Products Tab */}
        {activeTab === 3 && (
          <div className="animate-fade-up">
            <h3 className="mb-5 text-lg font-semibold text-ink">You might also like</h3>
            {!data ? (
              <div className="flex min-h-[200px] items-center justify-center">
                <Loader />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {data.map((product) => (
                  <ProductCard key={product._id} product={product} imageSizes={RELATED_IMAGE_SIZES} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductTabs;
