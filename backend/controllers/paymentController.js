import crypto from "crypto";
import Razorpay from "razorpay";
import Order from "../models/orderModel.js";
import asyncHandler from "../middlewares/asyncHandler.js";
import { httpError } from "../utils/httpError.js";

let razorpayClient;
const getRazorpay = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw httpError(500, "Payment gateway is not configured");
  }
  razorpayClient ??= new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  return razorpayClient;
};

const loadPayableOrder = async (orderId, user) => {
  if (!orderId) throw httpError(400, "orderId is required");
  const order = await Order.findById(orderId);
  if (!order || (!user.isAdmin && String(order.user) !== String(user._id))) throw httpError(404, "Order not found");
  return order;
};

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

// POST /api/orders/razorpay/create-order  { orderId }
// The amount is taken from the saved order, never from the client.
export const createRazorpayOrder = asyncHandler(async (req, res) => {
  const order = await loadPayableOrder(req.body.orderId, req.user);
  if (order.isPaid) throw httpError(400, "Order is already paid");

  const razorpayOrder = await getRazorpay().orders.create({
    amount: Math.round(order.totalPrice * 100),
    currency: "INR",
    receipt: `order_${order._id}`,
  });

  order.set("paymentResult.razorpay_order_id", razorpayOrder.id);
  await order.save();

  res.json({
    id: razorpayOrder.id,
    amount: razorpayOrder.amount,
    currency: razorpayOrder.currency,
    key: process.env.RAZORPAY_KEY_ID, // public key id, safe to expose
  });
});

// POST /api/orders/razorpay/verify
export const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw httpError(400, "Incomplete payment details");
  }

  const order = await loadPayableOrder(orderId, req.user);

  // The Razorpay order must be the one we created for this exact order
  if (order.paymentResult?.razorpay_order_id !== razorpay_order_id) {
    throw httpError(400, "Payment does not belong to this order");
  }

  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");
  if (!safeEqual(expected, razorpay_signature)) throw httpError(400, "Invalid payment signature");

  if (!order.isPaid) {
    order.isPaid = true;
    order.paidAt = Date.now();
    order.set({
      "paymentResult.id": razorpay_payment_id,
      "paymentResult.status": "Paid",
      "paymentResult.update_time": new Date().toISOString(),
      "paymentResult.email_address": req.user.email,
      "paymentResult.razorpay_signature": razorpay_signature,
    });
    await order.save();
  }

  res.json({ success: true, order });
});
