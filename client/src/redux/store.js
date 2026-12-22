import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query/react";
import { apiSlice } from "./api/apiSlice.js";
import authReducer from "./features/auth/authSlice.js";
import favoritesReducer from "./features/favorites/favoriteSlice.js";
import cartSliceReducer from "./features/cart/cartSlice.js";
import { getFavoritesFromLocalStorage } from "../Utils/localStorage.js";

const store = configureStore({
  reducer: {
    [apiSlice.reducerPath]: apiSlice.reducer,
    auth: authReducer,
    favorites: favoritesReducer,
    cart: cartSliceReducer,
  },
  // Favorites are read from localStorage once, here — not in every HeartIcon
  preloadedState: {
    favorites: getFavoritesFromLocalStorage(),
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
  devTools: import.meta.env.DEV,
});

setupListeners(store.dispatch);
export default store;
