import { apiSlice } from "./apiSlice";
import { RESTOCK_URL } from "../constants";

export const restockApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    restockProduct: builder.mutation({
      query: ({ productId, quantity }) => ({
        url: RESTOCK_URL,
        method: "POST",
        body: { productId, quantity },
      }),
      invalidatesTags: ["Restock", "Product", "Products", "FilteredProducts"],
    }),
    getAllRestockHistory: builder.query({
      query: () => `${RESTOCK_URL}/all`,
      providesTags: ["Restock"],
    }),
    updateRestockHistory: builder.mutation({
      query: ({ id, updatedData }) => ({
        url: `${RESTOCK_URL}/${id}`,
        method: "PUT",
        body: updatedData,
      }),
      invalidatesTags: ["Restock", "Product", "Products"],
    }),
    deleteRestockHistory: builder.mutation({
      query: (id) => ({
        url: `${RESTOCK_URL}/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Restock"],
    }),
  }),
});

export const {
  useRestockProductMutation,
  useGetAllRestockHistoryQuery,
  useUpdateRestockHistoryMutation,
  useDeleteRestockHistoryMutation,
} = restockApiSlice;
