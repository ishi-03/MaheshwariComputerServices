import mongoose from "mongoose";
import Product, { PUBLIC_LIST_FIELDS } from "../models/productModel.js";
import { KNOWN_BRANDS } from "../utils/productSpecs.js";
import asyncHandler from "../middlewares/asyncHandler.js";
import { httpError } from "../utils/httpError.js";
import {
  uploadImages,
  removeTempFiles,
  destroyImages,
  tmpPathsFromRequest,
} from "../utils/cloudinaryImages.js";

// Blank values are ignored (the stored value stays)
const TEXT_FIELDS = ["name", "description", "category", "brand", "storage", "RAM", "processor", "s_type", "keyboard", "adapter", "fingerprint"];
// Optional free text: a blank value clears the field
const CLEARABLE_TEXT_FIELDS = ["detailedDescription", "model", "screenSize", "display", "os", "graphics", "color", "warranty"];
const NUMBER_FIELDS = ["price", "purchasePrice", "originalPrice", "weight", "dimensions", "C_Type", "HDMI", "USB", "stock"];
const REQUIRED_ON_CREATE = ["name", "brand", "description", "price", "originalPrice", "category", "RAM", "storage", "processor"];
const ADMIN_LIST_FIELDS = "name images price purchasePrice brand model processor RAM storage stock category createdAt";

const isBlank = (v) => v === undefined || v === null || String(v).trim() === "";
const firstValue = (v) => (Array.isArray(v) ? v[0] : v);
const toList = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isAdminRequest = (req) => Boolean(req.user?.isAdmin);

// Reads known product fields from a multipart body. Numbers sent as "" become 0
// (same as the previous Number("") behaviour). Blank text fields are ignored, except the
// optional free-text ones, where a blank value clears the field.
const readProductFields = (fields = {}) => {
  const data = {};
  for (const key of TEXT_FIELDS) {
    const value = firstValue(fields[key]);
    if (!isBlank(value)) data[key] = String(value).trim();
  }
  for (const key of CLEARABLE_TEXT_FIELDS) {
    const value = firstValue(fields[key]);
    if (value !== undefined) data[key] = String(value ?? "").trim();
  }
  for (const key of NUMBER_FIELDS) {
    const value = firstValue(fields[key]);
    if (value === undefined) continue;
    const n = isBlank(value) ? 0 : Number(value);
    if (!Number.isFinite(n) || n < 0) throw httpError(400, `${key} must be a positive number`);
    data[key] = n;
  }

  // The create form sends ports as a JSON object: portCount = {"USB":2,"HDMI":1,"C_Type":1}
  const portCount = firstValue(fields.portCount);
  if (!isBlank(portCount)) {
    let ports;
    try {
      ports = typeof portCount === "string" ? JSON.parse(portCount) : portCount;
    } catch {
      throw httpError(400, "Invalid port count format");
    }
    for (const key of ["C_Type", "HDMI", "USB"]) {
      if (ports?.[key] !== undefined) data[key] = Math.max(0, Number(ports[key]) || 0);
    }
  }

  if (data.category && !mongoose.isValidObjectId(data.category)) throw httpError(400, "Invalid category");
  return data;
};

/* ───────────── Admin: create / update / delete ───────────── */

// POST /api/products (multipart: fields + images[])
export const addProduct = asyncHandler(async (req, res) => {
  const tmpPaths = tmpPathsFromRequest(req);

  let product;
  try {
    const data = readProductFields(req.fields);
    const missing = REQUIRED_ON_CREATE.filter((key) => data[key] === undefined);
    if (tmpPaths.length === 0) missing.push("images");
    if (missing.length) throw httpError(400, `Missing required fields: ${missing.join(", ")}`);

    product = new Product({
      C_Type: 0,
      HDMI: 0,
      USB: 0,
      stock: 0,
      purchasePrice: 0,
      ...data,
      detailedDescription: data.detailedDescription || data.description,
    });
    // Validate everything except images before uploading, so a bad request
    // never leaves orphaned images on Cloudinary
    await product.validate({ pathsToSkip: ["images"] });
  } catch (error) {
    await removeTempFiles(tmpPaths);
    throw error;
  }

  product.images = (await uploadImages(tmpPaths)).map((img) => img.url);
  await product.save();
  res.status(201).json(product);
});

// PUT /api/products/:id (multipart)
//   images (text, repeatable) = the gallery to keep, in order
//   images (files)            = new uploads appended to the gallery
export const updateProductDetails = asyncHandler(async (req, res) => {
  const tmpPaths = tmpPathsFromRequest(req);

  let data;
  let existing;
  try {
    data = readProductFields(req.fields);
    existing = await Product.findById(req.params.id).select("images").lean();
    if (!existing) throw httpError(404, "Product not found");
  } catch (error) {
    await removeTempFiles(tmpPaths);
    throw error;
  }

  const keptImages =
    req.fields?.images === undefined
      ? existing.images
      : toList(req.fields.images).filter((url) => typeof url === "string" && /^https?:\/\//i.test(url));

  const uploaded = (await uploadImages(tmpPaths)).map((img) => img.url);
  const merged = [...new Set([...keptImages, ...uploaded])];
  // Never wipe a whole gallery by accident (e.g. an empty or malformed images field)
  const images = merged.length ? merged : existing.images;

  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { ...data, images },
    { new: true, runValidators: true }
  );
  if (!product) throw httpError(404, "Product not found");

  const removed = existing.images.filter((url) => !images.includes(url));
  if (removed.length) await destroyImages(removed);

  res.json(product);
});

// DELETE /api/products/:id
export const removeProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id).select("images").lean();
  if (!product) throw httpError(404, "Product not found");

  await destroyImages(product.images);
  res.json({ message: "Product and images deleted successfully" });
});

/* ───────────── Public reads ───────────── */

// GET /api/products?keyword=&page=&limit=   (newest first)
export const fetchProducts = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 6, 1), 48);
  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const keyword = String(req.query.keyword || "").trim().slice(0, 100);
  const filter = keyword ? { name: { $regex: escapeRegex(keyword), $options: "i" } } : {};

  const [count, products] = await Promise.all([
    Product.countDocuments(filter),
    Product.find(filter)
      .select(PUBLIC_LIST_FIELDS)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const pages = Math.max(Math.ceil(count / limit), 1);
  res.json({ products, page, pages, total: count, hasMore: page < pages });
});

// GET /api/products/:id   (cost price and service tags only for admins)
export const fetchProductById = asyncHandler(async (req, res) => {
  const query = Product.findById(req.params.id);
  query.select(isAdminRequest(req) ? "+serviceTags" : "-purchasePrice");
  const product = await query.lean();
  if (!product) throw httpError(404, "Product not found");
  res.json(product);
});

// GET /api/products/allproducts (admin inventory)
export const fetchAllProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({})
    .select(ADMIN_LIST_FIELDS)
    .populate("category", "name")
    .sort({ createdAt: -1 })
    .lean();
  res.json(products);
});

// GET /api/products/top
export const fetchTopProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({})
    .select(PUBLIC_LIST_FIELDS)
    .sort({ rating: -1, createdAt: -1 })
    .limit(4)
    .lean();
  res.json(products);
});

// GET /api/products/new
export const fetchNewProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({}).select(PUBLIC_LIST_FIELDS).sort({ createdAt: -1 }).limit(5).lean();
  res.json(products);
});

// POST /api/products/filtered-products  { checked: [categoryIds], radio: [min, max], brands: [] }
export const filterProducts = asyncHandler(async (req, res) => {
  const { checked = [], radio = [], brands = [] } = req.body || {};
  const filter = {};

  const categoryIds = toList(checked).filter((id) => mongoose.isValidObjectId(id));
  if (categoryIds.length) filter.category = { $in: categoryIds };

  const brandList = toList(brands).filter((b) => typeof b === "string" && b);
  if (brandList.length) filter.brand = { $in: brandList };

  if (Array.isArray(radio) && radio.length === 2) {
    const [min, max] = radio.map(Number);
    if (Number.isFinite(min) && Number.isFinite(max)) filter.price = { $gte: min, $lte: max };
  }

  const products = await Product.find(filter).select(PUBLIC_LIST_FIELDS).sort({ createdAt: -1 }).lean();
  res.json(products);
});

// GET /api/products/enums — choices for the admin product forms: fixed lists for
// keyboard/adapter/…, and suggestions (common values + values already in use) for the rest
const FIXED_CHOICES = Object.freeze({
  s_types: Product.schema.path("s_type").enumValues,
  keyboards: Product.schema.path("keyboard").enumValues,
  adapters: Product.schema.path("adapter").enumValues,
  fingerprints: Product.schema.path("fingerprint").enumValues,
});

const COMMON_VALUES = {
  brands: KNOWN_BRANDS,
  RAM: ["4", "8", "12", "16", "24", "32", "64"],
  storage: ["128", "256", "512", "1024", "2048"],
  screenSizes: ["11.6", "12.5", "13.3", "14", "15.6", "16", "17.3", "23.8", "27"],
  displays: ["HD", "FHD", "FHD+", "WUXGA", "QHD", "QHD+", "2.2K", "2.8K OLED", "3K OLED", "UHD"],
  os: ["Windows 11 Home", "Windows 11 Pro", "Windows 10 Pro", "DOS", "macOS", "ChromeOS", "Ubuntu"],
  graphics: ["Intel UHD Graphics", "Intel Iris Xe", "Intel Arc Graphics", "AMD Radeon Graphics", "NVIDIA GeForce RTX 3050", "NVIDIA GeForce RTX 4050", "NVIDIA GeForce RTX 4060"],
  colors: ["Black", "Silver", "Grey", "White", "Blue", "Gold"],
  processors: [],
};
const SUGGESTION_PATHS = {
  brands: "brand", RAM: "RAM", storage: "storage", screenSizes: "screenSize", displays: "display",
  os: "os", graphics: "graphics", colors: "color", processors: "processor",
};
const NUMERIC_SUGGESTIONS = new Set(["RAM", "storage", "screenSizes"]);

export const getProductEnums = asyncHandler(async (req, res) => {
  const lists = Object.keys(SUGGESTION_PATHS);
  const inUse = await Promise.all(lists.map((list) => Product.distinct(SUGGESTION_PATHS[list])));

  const suggestions = {};
  lists.forEach((list, i) => {
    const values = [...new Set([...COMMON_VALUES[list], ...inUse[i]].map((v) => String(v ?? "").trim()).filter(Boolean))];
    suggestions[list] = NUMERIC_SUGGESTIONS.has(list)
      ? values.filter((v) => /^\d+(\.\d+)?$/.test(v)).sort((a, b) => Number(a) - Number(b))
      : values.sort((a, b) => a.localeCompare(b));
  });

  res.set("Cache-Control", "private, max-age=60");
  res.json({ ...FIXED_CHOICES, ...suggestions });
});

/* ───────────── Reviews ───────────── */

// POST /api/products/:id/reviews  { rating, comment }
export const addProductReview = asyncHandler(async (req, res) => {
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw httpError(400, "Rating must be between 1 and 5");
  if (!comment) throw httpError(400, "Comment is required");

  const product = await Product.findById(req.params.id);
  if (!product) throw httpError(404, "Product not found");

  if (product.reviews.some((r) => String(r.user) === String(req.user._id))) {
    throw httpError(400, "Product already reviewed");
  }

  product.reviews.push({ name: req.user.username, rating, comment, user: req.user._id });
  product.numReviews = product.reviews.length;
  product.rating = product.reviews.reduce((acc, r) => acc + r.rating, 0) / product.reviews.length;

  // Validate only what changed, so older products with legacy values can still be reviewed
  await product.save({ validateModifiedOnly: true });
  res.status(201).json({ message: "Review added" });
});
