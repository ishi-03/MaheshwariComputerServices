import { useMemo } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiShield, FiTruck, FiTool, FiAward, FiPhoneCall } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import { useGetFilteredProductsQuery } from "../redux/api/productApiSlice";
import Loader from "../components/Loader";
import Message from "../components/Message";
import DeviceArt from "../components/DeviceArt";
import ProductImage from "../components/ProductImage";
import ProductCard from "./Products/ProductCard";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { formatINR } from "../Utils/format";
import { priceInfo } from "../Utils/price";
import { shortName } from "../Utils/specs";
import { getErrorMessage } from "../Utils/errors";

const LATEST_COUNT = 6;
const LATEST_IMAGE_SIZES = "(min-width: 1280px) 400px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

// The featured image is only shown from the lg breakpoint; on phones it is hidden,
// so it is fetched eagerly (LCP) on desktop and never downloaded on mobile.
const isDesktopViewport = () =>
  typeof window === "undefined" || !window.matchMedia || window.matchMedia("(min-width: 1024px)").matches;

const perks = [
  { icon: FiShield, title: "Quality tested", text: "Every laptop is inspected before it ships" },
  { icon: FiAward, title: "Warranty included", text: "Peace of mind on every purchase" },
  { icon: FiTruck, title: "Free delivery", text: "Fast, safe shipping to your door" },
  { icon: FiTool, title: "After-sales service", text: "Real people, real support in Rajsamand" },
];

const Home = () => {
  useDocumentTitle();
  // One catalog request feeds the hero, brand counts and latest arrivals, and is
  // shared (cached) with the Shop page
  const { data: catalog = [], isLoading, error } = useGetFilteredProductsQuery({ checked: [], radio: [] });

  const brands = useMemo(() => {
    const counts = {};
    for (const p of catalog) if (p.brand) counts[p.brand] = (counts[p.brand] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [catalog]);
  const products = useMemo(() => catalog.slice(0, LATEST_COUNT), [catalog]); // API returns newest first
  const hero = products.find((p) => p.images?.[0]) || products[0];
  const heroPrice = priceInfo(hero);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-[28rem] w-[28rem] rounded-full bg-brand-500/20 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="container-page relative grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-200 ring-1 ring-white/15">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> Certified refurbished laptops
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] text-white sm:text-5xl lg:text-6xl">
              Premium laptops.
              <br />
              <span className="bg-gradient-to-r from-brand-400 to-orange-300 bg-clip-text text-transparent">
                Half the price.
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-300 sm:text-lg">
              Business-grade Dell, HP, Lenovo &amp; Apple machines — tested, cleaned, warrantied and ready to work.
              Wholesale rates for shops &amp; offices.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/shop" className="btn-primary px-6 py-3 text-base">
                Shop laptops <FiArrowRight />
              </Link>
              <a
                href="https://wa.me/919414173244"
                target="_blank"
                rel="noopener noreferrer"
                className="btn bg-white/10 px-6 py-3 text-base text-white ring-1 ring-white/20 hover:bg-white/20"
              >
                <FaWhatsapp className="text-emerald-400" /> Bulk enquiry
              </a>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-6">
              {[
                ["Top", "Brands only"],
                ["Tested", "Before dispatch"],
                ["Bulk", "Wholesale rates"],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="font-display text-2xl font-bold text-white">{v}</dt>
                  <dd className="text-xs text-slate-400">{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative hidden lg:block">
            {hero ? (
              <Link
                to={`/product/${hero._id}`}
                className="group relative block animate-fade-up overflow-hidden rounded-3xl bg-white p-3 shadow-2xl ring-1 ring-white/20 [animation-delay:120ms]"
              >
                {hero.images?.[0] ? (
                  <ProductImage
                    src={hero.images[0]}
                    alt={hero.name}
                    widths={[480, 640, 960, 1280]}
                    sizes="(min-width: 1280px) 600px, 50vw"
                    width={640}
                    height={480}
                    priority={isDesktopViewport()}
                    className="aspect-[4/3] w-full rounded-2xl object-contain transition duration-500 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl">
                    <DeviceArt product={hero} />
                  </div>
                )}
                {heroPrice.discount > 0 && (
                  <span className="badge absolute left-6 top-6 bg-brand-600 px-3 py-1 text-white shadow-sm">
                    {heroPrice.discount}% OFF
                  </span>
                )}
                <div className="flex items-center justify-between gap-4 px-2 pb-1 pt-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Featured</p>
                    <p className="truncate font-semibold text-ink">{shortName(hero.name)}</p>
                    {heroPrice.saving > 0 && (
                      <p className="text-sm font-semibold text-emerald-700">You save {formatINR(heroPrice.saving)}</p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    {heroPrice.saving > 0 && (
                      <p className="text-xs text-ink-muted">
                        {heroPrice.online ? "Online price" : "MRP"}{" "}
                        <span className="line-through">{formatINR(heroPrice.online || heroPrice.mrp)}</span>
                      </p>
                    )}
                    <p className="font-display text-2xl font-bold text-ink">{formatINR(heroPrice.sell)}</p>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="aspect-[4/3] rounded-3xl bg-white/5 ring-1 ring-white/10" />
            )}
          </div>
        </div>
      </section>

      {/* Perks */}
      <section className="container-page -mt-8 relative z-10">
        <div className="card grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {perks.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-4 p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Icon size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">{title}</p>
                <p className="mt-0.5 text-xs text-ink-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Brands */}
      {brands.length > 0 && (
        <section className="container-page mt-16">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow">Shop by brand</p>
              <h2 className="section-title mt-1">Trusted brands, tested by us</h2>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {brands.map(([b, count]) => (
              <Link
                key={b}
                to={`/shop?brand=${encodeURIComponent(b)}`}
                className="card-hover group flex items-center justify-between px-5 py-5"
              >
                <span>
                  <span className="block font-display text-xl font-bold text-ink">{b}</span>
                  <span className="text-xs text-ink-muted">{count} model{count > 1 ? "s" : ""}</span>
                </span>
                <FiArrowRight className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-brand-600" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Latest products */}
      <section className="container-page mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Fresh stock</p>
            <h2 className="section-title mt-1">Latest arrivals</h2>
          </div>
          <Link to="/shop" className="btn-secondary">
            View all <FiArrowRight />
          </Link>
        </div>

        <div className="mt-6">
          {isLoading ? (
            <Loader label="Loading products…" />
          ) : error ? (
            <Message variant="danger">{getErrorMessage(error, "Could not load products.")}</Message>
          ) : products.length === 0 ? (
            <div className="card p-12 text-center">
              <p className="text-lg font-semibold text-ink">New stock coming soon</p>
              <p className="mt-1 text-sm text-ink-muted">Check back shortly or give us a call.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <ProductCard key={p._id} product={p} imageSizes={LATEST_IMAGE_SIZES} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="container-page mt-16">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 px-8 py-10 text-white sm:px-12">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">Buying for your office or shop?</h2>
              <p className="mt-2 max-w-xl text-brand-100">
                Get special wholesale pricing on 5+ units. Call or WhatsApp us — we reply fast.
              </p>
            </div>
            <a href="tel:9414173244" className="btn bg-white px-6 py-3 text-base text-brand-700 hover:bg-brand-50">
              <FiPhoneCall /> 94141 73244
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
