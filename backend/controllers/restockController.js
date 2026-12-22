import mongoose from "mongoose";
import Product from "../models/productModel.js";
import { RestockHistory } from "../models/restockHistoryModel.js";
import asyncHandler from "../middlewares/asyncHandler.js";
import { httpError } from "../utils/httpError.js";

// POST /api/restock  { productId, quantity } — add stock and log it
export const restockProduct = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const quantity = Number(req.body.quantity);

  if (!mongoose.isValidObjectId(productId)) throw httpError(400, "Valid productId is required");
  if (!Number.isInteger(quantity) || quantity <= 0) throw httpError(400, "Quantity must be a positive whole number");

  // Atomic increment — no read-modify-write race
  const product = await Product.findByIdAndUpdate(
    productId,
    { $inc: { stock: quantity } },
    { new: true, projection: { stock: 1 } }
  ).lean();
  if (!product) throw httpError(404, "Product not found");

  const history = await RestockHistory.create({ product: productId, quantity });
  res.json({ message: "Product restocked successfully", stock: product.stock, history });
});

// GET /api/restock/all
export const getAllRestockHistory = asyncHandler(async (req, res) => {
  const history = await RestockHistory.find()
    .populate("product", "name images purchasePrice stock")
    .sort({ date: -1 })
    .lean();
  res.json(history);
});

// PUT /api/restock/:id  { quantity } — corrects a log entry and adjusts stock by the difference
export const updateRestock = asyncHandler(async (req, res) => {
  const quantity = Number(req.body.quantity);
  if (!Number.isInteger(quantity) || quantity < 0) throw httpError(400, "Quantity must be a non-negative whole number");

  const restock = await RestockHistory.findById(req.params.id);
  if (!restock) throw httpError(404, "Restock entry not found");

  const product = await Product.findById(restock.product).select("stock");
  if (!product) throw httpError(404, "Associated product not found");

  product.stock = Math.max(0, product.stock - restock.quantity + quantity);
  restock.quantity = quantity;
  await Promise.all([product.save(), restock.save()]);

  res.json({ message: "Restock entry updated", restock });
});

// DELETE /api/restock/:id — removes the log entry only (stock is not changed)
export const deleteRestock = asyncHandler(async (req, res) => {
  const deleted = await RestockHistory.findByIdAndDelete(req.params.id).lean();
  if (!deleted) throw httpError(404, "Restock history not found");
  res.json({ message: "Restock history deleted successfully" });
});
