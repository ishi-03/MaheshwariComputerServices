/** Reads and parses a JSON value from localStorage; returns `fallback` if missing or corrupt. */
export const readStoredJSON = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export const getFavoritesFromLocalStorage = () => {
  const favorites = readStoredJSON("favorites", []);
  return Array.isArray(favorites) ? favorites : [];
};

export const addFavoriteToLocalStorage = (product) => {
  const favorites = getFavoritesFromLocalStorage();
  if (!favorites.some((p) => p._id === product._id)) {
    favorites.push(product);
    localStorage.setItem("favorites", JSON.stringify(favorites));
  }
};

export const removeFavoriteFromLocalStorage = (productId) => {
  const favorites = getFavoritesFromLocalStorage().filter((product) => product._id !== productId);
  localStorage.setItem("favorites", JSON.stringify(favorites));
};
