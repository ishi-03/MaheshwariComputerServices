import mongoose from "mongoose";
import Order from "../models/orderModel.js";
import Product from "../models/productModel.js";
import asyncHandler from "../middlewares/asyncHandler.js";
import { httpError } from "../utils/httpError.js";

const round2 = (n) => Math.round(n * 100) / 100;

// Pricing rules (unchanged business logic): free shipping above 100, else 10; 15% tax.
export const calcPrices = (orderItems) => {
  const itemsPrice = orderItems.reduce((acc, item) => acc + item.price * item.qty, 0);
  const shippingPrice = itemsPrice > 100 ? 0 : 10;
  const taxPrice = round2(itemsPrice * 0.15);
  return {
    itemsPrice: round2(itemsPrice),
    shippingPrice,
    taxPrice,
    totalPrice: round2(itemsPrice + shippingPrice + taxPrice),
  };
};

const canAccessOrder = (order, user) =>
  user?.isAdmin || String(order.user?._id || order.user) === String(user?._id);

// POST /api/orders
export const createOrder = asyncHandler(async (req, res) => {
  const { orderItems, shippingAddress, paymentMethod } = req.body;

  if (!Array.isArray(orderItems) || orderItems.length === 0) throw httpError(400, "No order items");

  // Merge duplicate lines and validate quantities
  const qtyByProduct = new Map();
  for (const item of orderItems) {
    const id = String(item?.product || "");
    const qty = Number(item?.qty);
    if (!mongoose.isValidObjectId(id)) throw httpError(400, "Invalid product in order");
    if (!Number.isInteger(qty) || qty < 1) throw httpError(400, "Invalid quantity in order");
    qtyByProduct.set(id, (qtyByProduct.get(id) || 0) + qty);
  }

  const products = await Product.find({ _id: { $in: [...qtyByProduct.keys()] } })
    .select("name images price stock")
    .lean();
  const productById = new Map(products.map((p) => [String(p._id), p]));

  // Prices always come from the database, never from the client
  const dbOrderItems = [...qtyByProduct].map(([id, qty]) => {
    const product = productById.get(id);
    if (!product) throw httpError(400, "A product in your cart is no longer available");
    if (product.stock < qty) throw httpError(400, `Not enough stock for ${product.name}`);
    return { name: product.name, qty, image: product.images?.[0] || "", price: product.price, product: product._id };
  });

  const order = await Order.create({
    orderItems: dbOrderItems,
    user: req.user._id,
    shippingAddress,
    paymentMethod,
    ...calcPrices(dbOrderItems),
  });

  // Deduct stock in one round trip; the stock filter prevents overselling under concurrency
  await Product.bulkWrite(
    dbOrderItems.map((item) => ({
      updateOne: { filter: { _id: item.product, stock: { $gte: item.qty } }, update: { $inc: { stock: -item.qty } } },
    }))
  );

  res.status(201).json(order);
});

// GET /api/orders (admin)
export const getAllOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({}).populate("user", "username email").sort({ createdAt: -1 }).lean();
  res.json(orders);
});

// GET /api/orders/mine
export const getUserOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json(orders);
});

// GET /api/orders/total-orders (admin)
export const countTotalOrders = asyncHandler(async (req, res) => {
  res.json({ totalOrders: await Order.estimatedDocumentCount() });
});

// GET /api/orders/total-sales (admin)
export const calculateTotalSales = asyncHandler(async (req, res) => {
  const [result] = await Order.aggregate([{ $group: { _id: null, totalSales: { $sum: "$totalPrice" } } }]);
  res.json({ totalSales: result?.totalSales || 0 });
});

// GET /api/orders/total-sales-by-date (admin)
export const calculateTotalSalesByDate = asyncHandler(async (req, res) => {
  const salesByDate = await Order.aggregate([
    { $match: { isPaid: true, paidAt: { $ne: null } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt" } },
        totalSales: { $sum: "$totalPrice" },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  res.json(salesByDate);
});

// GET /api/orders/:id — owner or admin only
export const findOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate("user", "username email").lean();
  if (!order || !canAccessOrder(order, req.user)) throw httpError(404, "Order not found");
  res.json(order);
});

// PUT /api/orders/:id/pay (admin) — manual mark-as-paid for offline payments
export const markOrderAsPaid = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw httpError(404, "Order not found");

  order.isPaid = true;
  order.paidAt = Date.now();
  order.set({
    "paymentResult.status": "COMPLETED",
    "paymentResult.update_time": new Date().toISOString(),
  });
  if (req.body.razorpay_payment_id) order.set("paymentResult.id", req.body.razorpay_payment_id);
  if (req.body.email) order.set("paymentResult.email_address", req.body.email);

  res.json(await order.save());
});

// PUT /api/orders/:id/deliver (admin)
export const markOrderAsDelivered = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw httpError(404, "Order not found");

  order.isDelivered = true;
  order.deliveredAt = Date.now();
  res.json(await order.save());
});

// PUT /api/orders/:id/tracking (admin)
export const updateTrackingInfo = asyncHandler(async (req, res) => {
  const { awb, courier, invoiceUrl, trackingUrl } = req.body;

  const order = await Order.findById(req.params.id);
  if (!order) throw httpError(404, "Order not found");

  order.trackingInfo = { awb, courier, invoiceUrl, trackingUrl };
  await order.save();

  res.json({ message: "Tracking info updated", trackingInfo: order.trackingInfo });
});
