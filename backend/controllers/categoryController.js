import Category from "../models/categoryModel.js";
import asyncHandler from "../middlewares/asyncHandler.js";
import { httpError } from "../utils/httpError.js";

const cleanName = (name) => String(name || "").trim();

const assertUniqueName = async (name, exceptId) => {
  const existing = await Category.findOne({ name })
    .collation({ locale: "en", strength: 2 })
    .select("_id")
    .lean();
  if (existing && String(existing._id) !== String(exceptId)) throw httpError(400, "Category already exists");
};

// POST /api/category (admin)
export const createCategory = asyncHandler(async (req, res) => {
  const name = cleanName(req.body.name);
  if (!name) throw httpError(400, "Name is required");
  await assertUniqueName(name);

  res.status(201).json(await Category.create({ name }));
});

// PUT /api/category/:categoryId (admin)
export const updateCategory = asyncHandler(async (req, res) => {
  const name = cleanName(req.body.name);
  if (!name) throw httpError(400, "Name is required");

  const category = await Category.findById(req.params.categoryId);
  if (!category) throw httpError(404, "Category not found");
  await assertUniqueName(name, category._id);

  category.name = name;
  res.json(await category.save());
});

// DELETE /api/category/:categoryId (admin)
export const removeCategory = asyncHandler(async (req, res) => {
  const removed = await Category.findByIdAndDelete(req.params.categoryId).lean();
  if (!removed) throw httpError(404, "Category not found");
  res.json({ removed, message: "Removed successfully" });
});

// GET /api/category/categories
export const listCategory = asyncHandler(async (req, res) => {
  res.json(await Category.find({}).sort({ name: 1 }).lean());
});

// GET /api/category/:categoryId
export const readCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.categoryId).lean();
  if (!category) throw httpError(404, "Category not found");
  res.json(category);
});
