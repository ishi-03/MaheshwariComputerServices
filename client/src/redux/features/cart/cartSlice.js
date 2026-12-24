import { createSlice } from "@reduxjs/toolkit";
import { updateCart } from "../../../Utils/cartUtils";
import { readStoredJSON } from "../../../Utils/localStorage";

const EMPTY_CART = { cartItems: [], shippingAddress: {}, paymentMethod: "Razorpay" };

// Only what the cart, checkout and order pages use. Keeps the state (and the
// localStorage copy rewritten on every change) small.
const CART_ITEM_FIELDS = ["_id", "product", "name", "images", "image", "brand", "color", "price", "originalPrice", "onlinePrice", "stock", "qty"];
const toCartItem = (product) =>
  Object.fromEntries(CART_ITEM_FIELDS.filter((key) => product[key] !== undefined).map((key) => [key, product[key]]));

const storedCart = readStoredJSON("cart", null);
const initialState = Array.isArray(storedCart?.cartItems) ? storedCart : EMPTY_CART;

const persist = (state) => localStorage.setItem("cart", JSON.stringify(state));

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (state, action) => {
      const item = toCartItem(action.payload);
      const exists = state.cartItems.some((x) => x._id === item._id);
      state.cartItems = exists
        ? state.cartItems.map((x) => (x._id === item._id ? item : x))
        : [...state.cartItems, item];
      return updateCart(state);
    },

    removeFromCart: (state, action) => {
      state.cartItems = state.cartItems.filter((x) => x._id !== action.payload);
      return updateCart(state);
    },

    saveShippingAddress: (state, action) => {
      state.shippingAddress = action.payload;
      persist(state);
    },

    savePaymentMethod: (state, action) => {
      state.paymentMethod = action.payload;
      persist(state);
    },

    clearCartItems: (state) => {
      state.cartItems = [];
      persist(state);
    },

    clearEntireCart: (state) => {
      state.cartItems = [];
      state.shippingAddress = {};
      state.paymentMethod = "Razorpay";
      localStorage.removeItem("cart");
    },

    resetCart: () => EMPTY_CART,
  },
});

export const {
  addToCart,
  removeFromCart,
  savePaymentMethod,
  saveShippingAddress,
  clearEntireCart,
  clearCartItems,
  resetCart,
} = cartSlice.actions;

export default cartSlice.reducer;
