import { FaHeart, FaRegHeart } from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";
import { addToFavorites, removeFromFavorites } from "../../redux/features/favorites/favoriteSlice";
import { addFavoriteToLocalStorage, removeFavoriteFromLocalStorage } from "../../Utils/localStorage";

const HeartIcon = ({ product }) => {
  const dispatch = useDispatch();
  // Subscribe to a boolean, so toggling one favorite re-renders only that heart
  const isFavorite = useSelector((state) => state.favorites.some((p) => p._id === product._id));

  const toggleFavorite = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isFavorite) {
      dispatch(removeFromFavorites(product));
      removeFavoriteFromLocalStorage(product._id);
    } else {
      dispatch(addToFavorites(product));
      addFavoriteToLocalStorage(product);
    }
  };

  return (
    <button
      type="button"
      aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
      aria-pressed={isFavorite}
      className="grid h-9 w-9 place-items-center rounded-full bg-white/90 shadow-sm ring-1 ring-slate-200 backdrop-blur transition hover:scale-110"
      onClick={toggleFavorite}
    >
      {isFavorite ? (
        <FaHeart className="text-brand-600" aria-hidden="true" />
      ) : (
        <FaRegHeart className="text-slate-500" aria-hidden="true" />
      )}
    </button>
  );
};

export default HeartIcon;
