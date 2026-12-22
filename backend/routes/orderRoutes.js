import express from "express";
import {
  createOrder,
  getAllOrders,
  getUserOrders,
  countTotalOrders,
  calculateTotalSales,
  calculateTotalSalesByDate,
  findOrderById,
  markOrderAsPaid,
  markOrderAsDelivered,
  updateTrackingInfo,
} from "../controllers/orderController.js";
import { createRazorpayOrder, verifyRazorpayPayment } from "../controllers/paymentController.js";
import { authenticate, authorizeAdmin } from "../middlewares/authMiddleware.js";
import checkId from "../middlewares/checkId.js";

const router = express.Router();
const admin = [authenticate, authorizeAdmin];

// Razorpay
router.post("/razorpay/create-order", authenticate, createRazorpayOrder);
router.post("/razorpay/verify", authenticate, verifyRazorpayPayment);

router.route("/").post(authenticate, createOrder).get(...admin, getAllOrders);
router.get("/mine", authenticate, getUserOrders);

// Dashboard stats (admin only — business data)
router.get("/total-orders", ...admin, countTotalOrders);
router.get("/total-sales", ...admin, calculateTotalSales);
router.get("/total-sales-by-date", ...admin, calculateTotalSalesByDate);

router.put("/:id/pay", checkId(), ...admin, markOrderAsPaid);
router.put("/:id/deliver", checkId(), ...admin, markOrderAsDelivered);
router.put("/:id/tracking", checkId(), ...admin, updateTrackingInfo);
router.get("/:id", checkId(), authenticate, findOrderById);

export default router;
