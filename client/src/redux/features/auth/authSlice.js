import { createSlice } from "@reduxjs/toolkit";
import { readStoredJSON } from "../../../Utils/localStorage";

const SESSION_MS = 30 * 24 * 60 * 60 * 1000; // matches the 30-day auth cookie

// Drop a stored session once its cookie has expired, so the UI does not show a
// signed-in user whose API calls would all fail with 401.
const loadUserInfo = () => {
  const expiresAt = Number(localStorage.getItem("expirationTime") || 0);
  if (expiresAt && Date.now() > expiresAt) {
    localStorage.removeItem("userInfo");
    localStorage.removeItem("expirationTime");
    return null;
  }
  return readStoredJSON("userInfo", null);
};

const authSlice = createSlice({
  name: "auth",
  initialState: { userInfo: loadUserInfo() },
  reducers: {
    setCredentials: (state, action) => {
      state.userInfo = action.payload;
      localStorage.setItem("userInfo", JSON.stringify(action.payload));
      localStorage.setItem("expirationTime", String(Date.now() + SESSION_MS));
    },
    logout: (state) => {
      state.userInfo = null;
      localStorage.clear();
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;

export default authSlice.reducer;
