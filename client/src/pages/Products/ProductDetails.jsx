import { useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  useGetProductDetailsQuery,
  useCreateReviewMutation,
} from "../../redux/api/productApiSlice";
import Loader from "../../components/Loader";
import Message from "../../components/Message";
import {
  FiArrowLeft,
  FiShoppingCart,
  FiChevronLeft,
  FiChevronRight,
  FiTruck,
  FiShield,
  FiCheckCircle,
  FiInfo,
  FiMonitor,
  FiCpu,
  FiHardDrive,
  FiDatabase,
  FiDroplet,
  FiType,
  FiBatteryCharging,
  FiAward,
  FiLock,
  FiPackage,
  FiMaximize,
  FiTag,
  FiZap,
  FiGrid,
  FiTablet,
  FiBox,
} from "react-icons/fi";
import { BsGpuCard } from "react-icons/bs";
import HeartIcon from "./HeartIcon";
import Ratings from "./Ratings";
import ProductTabs from "./ProductTabs";
import { addToCart } from "../../redux/features/cart/cartSlice";
import DeviceArt from "../../components/DeviceArt";
import ProductImage from "../../components/ProductImage";
import { formatINR } from "../../Utils/format";
import { priceInfo } from "../../Utils/price";
import { getErrorMessage } from "../../Utils/errors";
import { averageRating } from "../../Utils/rating";
import { formatRam, formatScreen, formatStorage } from "../../Utils/specs";
import useDocumentTitle from "../../hooks/useDocumentTitle";

const TRUST_BADGES = [
  { icon: FiTruck, text: "Free shipping" },
  { icon: FiShield, text: "Warranty" },
  { icon: FiCheckCircle, text: "Quality checked" },
];

// Gallery sits in half of the 1280px container on lg+, full width below
const MAIN_IMAGE_WIDTHS = [480, 640, 960, 1280];
const MAIN_IMAGE_SIZES = "(min-width: 1280px) 560px, (min-width: 1024px) 50vw, 100vw";
const THUMB_IMAGE_WIDTHS = [96, 192];

/** A price the customer does not pay, crossed out under its label. */
const ComparePrice = ({ label, value }) => (
  <div className="flex-1 px-4 py-3">
    <dt className="text-xs text-ink-muted">{label}</dt>
    <dd className="mt-0.5 text-lg font-semibold text-slate-500 line-through">{formatINR(value)}</dd>
  </div>
);

/** Short single-line meta description (search snippets show ~160 characters). */
const toMetaDescription = (text) => {
  const clean = typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  if (!clean) return undefined;
  return clean.length > 160 ? `${clean.slice(0, 157).trimEnd()}…` : clean;
};

const ProductDetails = () => {
  const { id: productId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [currentImgIdx, setCurrentImgIdx] = useState(0);

  const { data: product, isLoading, refetch, error } = useGetProductDetailsQuery(productId);

  useDocumentTitle(product?.name || "Product", toMetaDescription(product?.description));

  const { userInfo } = useSelector((state) => state.auth);

  const [createReview, { isLoading: loadingProductReview }] = useCreateReviewMutation();

  const submitHandler = async (e) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) {
      return toast.error("Please select a rating between 1 and 5.");
    }
    if (!comment.trim()) {
      return toast.error("Please provide a comment.");
    }

    try {
      await createReview({
        productId,
        rating,
        comment,
      }).unwrap();

      refetch();
      setRating(0);
      setComment("");
      toast.success("Review created successfully");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to submit review"));
    }
  };

  const addToCartHandler = () => {
    dispatch(addToCart({ ...product, qty }));
    navigate("/cart");
  };

  const nextImage = () => {
    if (product?.images?.length > 1) {
      setCurrentImgIdx((prev) => (prev + 1) % product.images.length);
    }
  };

  const prevImage = () => {
    if (product?.images?.length > 1) {
      setCurrentImgIdx((prev) => (prev - 1 + product.images.length) % product.images.length);
    }
  };

  // Derived from the product only (not from the review form state that re-renders this page on every keystroke)
  const specs = useMemo(
    () =>
      product
        ? [
            { label: "Processor", icon: FiCpu, value: product.processor },
            { label: "RAM", icon: FiHardDrive, value: formatRam(product.RAM) },
            { label: "Storage", icon: FiDatabase, value: product.storage ? `${formatStorage(product.storage)} SSD` : undefined },
            { label: "Screen Size", icon: FiMonitor, value: formatScreen(product.screenSize) },
            { label: "Display", icon: FiMaximize, value: product.display },
            { label: "Screen Type", icon: FiTablet, value: product.s_type },
            { label: "Graphics", icon: BsGpuCard, value: product.graphics },
            { label: "Operating System", icon: FiGrid, value: product.os },
            { label: "Model", icon: FiBox, value: product.model },
            { label: "Color", icon: FiDroplet, value: product.color },
            { label: "Keyboard", icon: FiType, value: product.keyboard },
            { label: "Adapter", icon: FiBatteryCharging, value: product.adapter },
            { label: "Warranty", icon: FiAward, value: product.warranty },
            { label: "Fingerprint", icon: FiLock, value: product.fingerprint },
            { label: "Weight", icon: FiPackage, value: product.weight ? `${product.weight} kg` : undefined },
            { label: "Dimensions", icon: FiMaximize, value: product.dimensions ? `${product.dimensions} cm` : undefined },
          ].filter((item) => item.value)
        : [],
    [product]
  );

  // Ports: support both the legacy `ports` array and the per-port count fields.
  const ports = useMemo(
    () =>
      product
        ? product.ports?.length > 0
          ? product.ports.map((port) => ({ name: port, count: product.portCount?.[port] || 1 }))
          : [
              { name: "USB Type-C", count: product.C_Type },
              { name: "HDMI", count: product.HDMI },
              { name: "USB", count: product.USB },
            ].filter((p) => Number(p.count) > 0)
        : [],
    [product]
  );

  const reviews = product?.reviews || [];
  const avgRating = product?.rating ?? averageRating(reviews);
  const reviewCount = product?.numReviews ?? reviews.length;

  const { sell, mrp, online, saving, discount } = priceInfo(product);
  const inStock = product?.stock > 0;

  return (
    <div className="container-page py-6 sm:py-8">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition hover:text-brand-600"
      >
        <FiArrowLeft /> Back to products
      </Link>

      {isLoading ? (
        <div className="flex min-h-[500px] items-center justify-center">
          <Loader />
        </div>
      ) : error ? (
        <Message variant="danger">{getErrorMessage(error, "Something went wrong.")}</Message>
      ) : (
        <div className="animate-fade-up">
          {/* Main Product Layout */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left: Gallery */}
            <div className="lg:col-span-6">
              <div className="card p-3 sm:p-4 lg:sticky lg:top-24">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-50">
                  {product.images?.[currentImgIdx] ? (
                    <ProductImage
                      src={product.images[currentImgIdx]}
                      alt={`${product.name} - ${currentImgIdx + 1}`}
                      priority
                      widths={MAIN_IMAGE_WIDTHS}
                      sizes={MAIN_IMAGE_SIZES}
                      width={640}
                      height={480}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <DeviceArt product={product} caption />
                  )}

                  {discount > 0 && (
                    <span className="badge absolute left-3 top-3 bg-brand-600 px-3 py-1 text-white shadow-sm">
                      {discount}% OFF
                    </span>
                  )}

                  <div className="absolute right-3 top-3">
                    <HeartIcon product={product} />
                  </div>

                  {product.images?.length > 1 && (
                    <>
                      <button
                        onClick={prevImage}
                        aria-label="Previous image"
                        className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-card ring-1 ring-slate-200 transition hover:bg-white hover:text-brand-600"
                      >
                        <FiChevronLeft size={20} />
                      </button>
                      <button
                        onClick={nextImage}
                        aria-label="Next image"
                        className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-card ring-1 ring-slate-200 transition hover:bg-white hover:text-brand-600"
                      >
                        <FiChevronRight size={20} />
                      </button>
                      <span className="absolute bottom-3 right-3 rounded-full bg-ink/70 px-2.5 py-0.5 text-xs font-medium text-white">
                        {currentImgIdx + 1} / {product.images.length}
                      </span>
                    </>
                  )}
                </div>

                {/* Thumbnails */}
                {product.images?.length > 1 && (
                  <div className="scroll-thin mt-3 flex gap-2 overflow-x-auto pb-1">
                    {product.images.map((src, idx) => (
                      <button
                        key={idx}
                        onClick={() => setCurrentImgIdx(idx)}
                        aria-label={`Show image ${idx + 1}`}
                        className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-50 ring-2 transition ${
                          currentImgIdx === idx ? "ring-brand-600" : "ring-transparent hover:ring-slate-300"
                        }`}
                      >
                        <ProductImage
                          src={src}
                          alt=""
                          widths={THUMB_IMAGE_WIDTHS}
                          sizes="80px"
                          width={80}
                          height={64}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Product Info */}
            <div className="space-y-6 lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {product.brand && <span className="eyebrow">{product.brand}</span>}
                  {product.category?.name && <span className="badge-slate">{product.category.name}</span>}
                </div>
                <h1 className="mt-2 text-2xl font-bold leading-tight text-ink sm:text-3xl">{product.name}</h1>
                <div className="mt-3 flex items-center gap-2">
                  <Ratings value={avgRating} />
                  <span className="text-sm text-ink-muted">
                    {Number(avgRating).toFixed(1)} · {reviewCount} {reviewCount === 1 ? "review" : "reviews"}
                  </span>
                </div>
                {product.description && (
                  <p className="mt-4 leading-relaxed text-ink-soft">{product.description}</p>
                )}
              </div>

              {/* Price + purchase */}
              <div className="card p-5 sm:p-6">
                {(mrp > 0 || online > 0) && (
                  <dl className="mb-5 flex divide-x divide-slate-200 rounded-xl bg-slate-50">
                    {mrp > 0 && <ComparePrice label="MRP" value={mrp} />}
                    {online > 0 && <ComparePrice label="Online price" value={online} />}
                  </dl>
                )}
                <p className="text-sm text-ink-muted">Our price</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-3">
                  <span className="font-display text-3xl font-bold text-ink sm:text-4xl">{formatINR(sell)}</span>
                  {saving > 0 && (
                    <span className="badge-green px-3 py-1 text-sm">
                      You save {formatINR(saving)} ({discount}%)
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-ink-muted">Inclusive of all taxes</p>
                {userInfo?.isAdmin && product.purchasePrice ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    <FiTag /> Cost (admin only): {formatINR(product.purchasePrice)}
                  </p>
                ) : null}

                <div className="mt-5">
                  {inStock ? (
                    <span className={product.stock <= 3 ? "badge-amber" : "badge-green"}>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          product.stock <= 3 ? "bg-amber-500" : "bg-emerald-500"
                        }`}
                      />
                      {product.stock <= 3 ? `Only ${product.stock} left` : `${product.stock} in stock`}
                    </span>
                  ) : (
                    <span className="badge-red">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> Out of stock
                    </span>
                  )}
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                  {inStock && (
                    <div className="sm:w-28">
                      <label htmlFor="qty" className="label">
                        Quantity
                      </label>
                      <select
                        id="qty"
                        value={qty}
                        onChange={(e) => setQty(Number(e.target.value))}
                        className="input"
                      >
                        {[...Array(Math.min(product.stock, 10)).keys()].map((x) => (
                          <option key={x + 1} value={x + 1}>
                            {x + 1}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button
                    onClick={addToCartHandler}
                    disabled={product.stock === 0}
                    className="btn-primary flex-1 py-3 text-base"
                  >
                    <FiShoppingCart />
                    {product.stock === 0 ? "Out of stock" : "Add to cart"}
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-3 gap-2 border-t border-slate-100 pt-5 text-center text-xs text-ink-muted">
                  {TRUST_BADGES.map(({ icon: Icon, text }) => (
                    <div key={text} className="flex flex-col items-center gap-1.5">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
                        <Icon />
                      </span>
                      {text}
                    </div>
                  ))}
                </div>
              </div>

              {/* Key highlights */}
              {specs.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {specs.slice(0, 4).map(({ label, icon: Icon, value }) => (
                    <div key={label} className="flex items-center gap-3 rounded-xl border border-slate-200/70 bg-white p-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-ink-soft">
                        <Icon />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wider text-ink-muted">{label}</p>
                        <p className="truncate text-sm font-semibold text-ink">{value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Details */}
          {product.detailedDescription && (
            <section className="card mt-10 p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-xl font-bold text-ink">
                <FiInfo className="text-brand-600" /> Product details
              </h2>
              <p className="mt-4 whitespace-pre-line leading-relaxed text-ink-soft">{product.detailedDescription}</p>
            </section>
          )}

          {/* Specifications */}
          {specs.length > 0 && (
            <section className="card mt-6 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                <h2 className="text-xl font-bold text-ink">Specifications</h2>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                {specs.map(({ label, icon: Icon, value }) => (
                  <div
                    key={label}
                    className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6"
                  >
                    <Icon className="shrink-0 text-slate-400" />
                    <dt className="w-28 shrink-0 text-sm text-ink-muted">{label}</dt>
                    <dd className="text-sm font-semibold text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* Ports */}
          {ports.length > 0 && (
            <section className="card mt-6 p-5 sm:p-6">
              <h2 className="text-xl font-bold text-ink">Available ports</h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {ports.map((port) => (
                  <div
                    key={port.name}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
                  >
                    <FiZap className="text-brand-600" />
                    <span className="text-sm font-medium text-ink">{port.name}</span>
                    <span className="badge-red">×{port.count}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Product Tabs */}
          <section className="card mt-6 p-5 sm:p-6">
            <ProductTabs
              loadingProductReview={loadingProductReview}
              userInfo={userInfo}
              submitHandler={submitHandler}
              rating={rating}
              setRating={setRating}
              comment={comment}
              setComment={setComment}
              product={product}
            />
          </section>
        </div>
      )}
    </div>
  );
};

// Remount per product so the gallery index, quantity and review form start fresh
// when moving between products (e.g. via related products)
const ProductDetailsPage = () => {
  const { id } = useParams();
  return <ProductDetails key={id} />;
};

export default ProductDetailsPage;
