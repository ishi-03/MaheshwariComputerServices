import { PRODUCT_URL, UPLOAD_URL } from "../constants";
import { apiSlice } from "./apiSlice";

export const productApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({

    getProducts: builder.query({
      query: ({ keyword }) => ({
        url: `${PRODUCT_URL}`,
        params: { keyword },
      }),
      keepUnusedDataFor: 5,
      providesTags: ["Products"],
    }),

    getProductById: builder.query({
      query: (productId) => `${PRODUCT_URL}/${productId}`,
      providesTags: (result, error, productId) => [
        { type: "Product", id: productId },
      ],
      keepUnusedDataFor: 0,
      refetchOnMountOrArgChange: true,
    }),

    allProducts: builder.query({
      query: () => `${PRODUCT_URL}/allproducts`,
      providesTags: ["Products"],
    }),

    importProducts: builder.mutation({
      query: (formData) => ({
        url: `${PRODUCT_URL}/import`,
        method: "POST",
        body: formData,
      }),
      invalidatesTags: (result, error, formData) =>
        formData.get("dryRun") === "true" ? [] : ["Product", "Products", "FilteredProducts", "Category"],
    }),

    getProductDetails: builder.query({
      query: (productId) => `${PRODUCT_URL}/${productId}`,
      providesTags: (result, error, productId) => [{ type: "Product", id: productId }],
      keepUnusedDataFor: 60,
    }),

    createProduct: builder.mutation({
      query: (productData) => ({
        url: `${PRODUCT_URL}`,
        method: "POST",
        body: productData,
      }),
      invalidatesTags: ["Product", "Products", "FilteredProducts"],
    }),

  updateProduct: builder.mutation({
  query: ({ productId, formData }) => ({
    url: `${PRODUCT_URL}/${productId}`,
    method: "PUT",
    body: formData,
    formData: true, 
  }),
  invalidatesTags: ["Product", "Products", "FilteredProducts"], 
}),

    uploadProductImage: builder.mutation({
      query: (data) => ({
        url: `${UPLOAD_URL}`,
        method: "POST",
        body: data,
      }),
    }),

    deleteProduct: builder.mutation({
      query: (productId) => ({
        url: `${PRODUCT_URL}/${productId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Product", "Products", "FilteredProducts"],
    }),

    createReview: builder.mutation({
      query: (data) => ({
        url: `${PRODUCT_URL}/${data.productId}/reviews`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Product"],
    }),

    getTopProducts: builder.query({
      query: () => `${PRODUCT_URL}/top`,
      keepUnusedDataFor: 5,
    }),

    getNewProducts: builder.query({
      query: () => `${PRODUCT_URL}/new`,
      keepUnusedDataFor: 5,
    }),

    getFilteredProducts: builder.query({
      query: ({ checked, radio, brands }) => ({
        url: `${PRODUCT_URL}/filtered-products`,
        method: "POST",
        body: { checked, radio, brands },
      }),
      // Home and Shop share this catalog request; reuse it for a minute instead of
      // refetching on every page visit (admin edits invalidate it immediately)
      keepUnusedDataFor: 60,
      refetchOnMountOrArgChange: 60,
      providesTags: (result, error, { checked, radio, brands }) => [
        {
          type: "FilteredProducts",
          id: `${checked?.join("-") || "none"}_${radio?.join("-") || "none"}_${brands?.join("-") || "none"}`,
        },
      ],
    }),

    getProductEnums: builder.query({
      query: () => `${PRODUCT_URL}/enums`,
      keepUnusedDataFor: 3600, // static per deploy
    }),

  }),
});

export const {
  useGetProductByIdQuery,
  useGetProductsQuery,
  useGetProductDetailsQuery,
  useAllProductsQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useCreateReviewMutation,
  useGetTopProductsQuery,
  useGetNewProductsQuery,
  useUploadProductImageMutation,
  useGetFilteredProductsQuery,
  useGetProductEnumsQuery,
  useImportProductsMutation,
} = productApiSlice;
