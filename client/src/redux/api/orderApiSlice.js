import { apiSlice } from "./apiSlice";
import { ORDERS_URL, RAZORPAY_URL } from "../constants";

const ORDER_LIST = { type: "Order", id: "LIST" };
const orderTag = (id) => ({ type: "Order", id });

export const orderApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    createOrder: builder.mutation({
      query: (order) => ({ url: ORDERS_URL, method: "POST", body: order }),
      // Stock changed and a new order exists
      invalidatesTags: [ORDER_LIST, "Products", "FilteredProducts", "Product"],
    }),

    getOrderDetails: builder.query({
      query: (id) => `${ORDERS_URL}/${id}`,
      providesTags: (result, error, id) => [orderTag(id)],
    }),

    updateTrackingInfo: builder.mutation({
      query: ({ orderId, trackingData }) => ({
        url: `${ORDERS_URL}/${orderId}/tracking`,
        method: "PUT",
        body: trackingData,
      }),
      invalidatesTags: (result, error, { orderId }) => [orderTag(orderId), ORDER_LIST],
    }),

    // Admin: mark an order paid manually (offline payment)
    payOrder: builder.mutation({
      query: ({ orderId, details }) => ({ url: `${ORDERS_URL}/${orderId}/pay`, method: "PUT", body: details }),
      invalidatesTags: (result, error, { orderId }) => [orderTag(orderId), ORDER_LIST],
    }),

    // Amount is computed by the server from the saved order
    createRazorpayOrder: builder.mutation({
      query: ({ orderId }) => ({ url: `${RAZORPAY_URL}/create-order`, method: "POST", body: { orderId } }),
    }),

    verifyRazorpayPayment: builder.mutation({
      query: (data) => ({ url: `${RAZORPAY_URL}/verify`, method: "POST", body: data }),
      invalidatesTags: (result, error, { orderId }) => [orderTag(orderId), ORDER_LIST],
    }),

    getMyOrders: builder.query({
      query: () => `${ORDERS_URL}/mine`,
      providesTags: [ORDER_LIST],
      keepUnusedDataFor: 5,
    }),

    getOrders: builder.query({
      query: () => ORDERS_URL,
      providesTags: [ORDER_LIST],
    }),

    deliverOrder: builder.mutation({
      query: (orderId) => ({ url: `${ORDERS_URL}/${orderId}/deliver`, method: "PUT" }),
      invalidatesTags: (result, error, orderId) => [orderTag(orderId), ORDER_LIST],
    }),

    getTotalOrders: builder.query({
      query: () => `${ORDERS_URL}/total-orders`,
      providesTags: [ORDER_LIST],
    }),

    getTotalSales: builder.query({
      query: () => `${ORDERS_URL}/total-sales`,
      providesTags: [ORDER_LIST],
    }),

    getTotalSalesByDate: builder.query({
      query: () => `${ORDERS_URL}/total-sales-by-date`,
      providesTags: [ORDER_LIST],
    }),
  }),
});

export const {
  useGetTotalOrdersQuery,
  useGetTotalSalesQuery,
  useGetTotalSalesByDateQuery,
  useCreateOrderMutation,
  useGetOrderDetailsQuery,
  usePayOrderMutation,
  useCreateRazorpayOrderMutation,
  useVerifyRazorpayPaymentMutation,
  useGetMyOrdersQuery,
  useDeliverOrderMutation,
  useGetOrdersQuery,
  useUpdateTrackingInfoMutation,
} = orderApiSlice;
