import { fetchBaseQuery, createApi } from "@reduxjs/toolkit/query/react";
import { BASE_URL } from "../constants";

const baseQuery = fetchBaseQuery({
  baseUrl: BASE_URL,
  credentials: "include", // auth is an httpOnly cookie
});

export const apiSlice = createApi({
  baseQuery,
  tagTypes: ["Product", "Products", "FilteredProducts", "Order", "User", "Category", "Restock"],
  endpoints: () => ({}),
});
