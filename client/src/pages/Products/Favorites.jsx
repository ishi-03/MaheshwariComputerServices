import { useMemo } from "react";
import { useSelector } from "react-redux";
import { selectFavoriteProduct } from "../../redux/features/favorites/favoriteSlice";
import { useGetFilteredProductsQuery } from "../../redux/api/productApiSlice";
import ProductCard from "./ProductCard";
import { FiHeart, FiArrowRight } from "react-icons/fi";
import { useNavigate } from "react-router";
import useDocumentTitle from "../../hooks/useDocumentTitle";

// 1 / 2 (sm) / 3 (lg) / 4 (xl) columns inside the 1280px container
const FAVORITE_IMAGE_SIZES = "(min-width: 1280px) 288px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

/** Saved favourites are copies from the day they were saved: show today's price, stock and photos instead. */
const useFreshFavorites = () => {
  const saved = useSelector(selectFavoriteProduct);
  const { data: catalog } = useGetFilteredProductsQuery({ checked: [], radio: [] }, { skip: saved.length === 0 });

  return useMemo(() => {
    if (!catalog) return saved;
    const current = new Map(catalog.map((product) => [product._id, product]));
    return saved.map((product) => current.get(product._id) || { ...product, stock: 0 });
  }, [catalog, saved]);
};

const Favorites = () => {
  useDocumentTitle("Favorites");
  const favorites = useFreshFavorites();
  const navigate = useNavigate();

  return (
    <div className="container-page py-8 sm:py-10">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Wishlist</p>
          <h1 className="section-title mt-1">Your favorites</h1>
          <p className="mt-2 text-ink-muted">Your handpicked collection of laptops, saved for later.</p>
        </div>
        {favorites.length > 0 && (
          <span className="badge-red px-3 py-1 text-sm">
            <FiHeart /> {favorites.length} {favorites.length === 1 ? "product" : "products"}
          </span>
        )}
      </div>

      {favorites.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {favorites.map((product) => (
            <ProductCard key={product._id} product={product} imageSizes={FAVORITE_IMAGE_SIZES} />
          ))}
        </div>
      ) : (
        <div className="card mx-auto max-w-lg px-6 py-16 text-center animate-fade-up">
          <span className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-full bg-brand-50 text-brand-600">
            <FiHeart size={34} />
          </span>
          <h2 className="text-2xl font-bold text-ink">No favorites yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-ink-muted">
            Start exploring our products and add items to your favorites by clicking the heart icon.
          </p>
          <button onClick={() => navigate("/shop")} className="btn-primary mt-8 px-6 py-3">
            Browse products <FiArrowRight />
          </button>
        </div>
      )}
    </div>
  );
};

export default Favorites;
