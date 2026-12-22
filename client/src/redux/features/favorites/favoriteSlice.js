import { createSlice } from "@reduxjs/toolkit";

// Initial state is preloaded from localStorage in store.js
const favoriteSlice = createSlice({
  name: "favorites",
  initialState: [],
  reducers: {
    addToFavorites: (state, action) => {
      if (!state.some((product) => product._id === action.payload._id)) {
        state.push(action.payload);
      }
    },
    removeFromFavorites: (state, action) => state.filter((product) => product._id !== action.payload._id),
    setFavorites: (state, action) => action.payload,
    clearFavorites: () => {
      localStorage.removeItem("favorites");
      return [];
    },
  },
});

export const { addToFavorites, removeFromFavorites, setFavorites, clearFavorites } = favoriteSlice.actions;
export const selectFavoriteProduct = (state) => state.favorites;
export default favoriteSlice.reducer;
