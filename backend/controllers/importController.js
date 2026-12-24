import asyncHandler from "../middlewares/asyncHandler.js";
import Product from "../models/productModel.js";
import { importExcel } from "../services/excelImport.js";
import { tidyLotProduct } from "../services/importHelpers.js";
import { httpError } from "../utils/httpError.js";
import { buildLotSheet } from "../utils/lotSheet.js";
import { buildProductSheet } from "../utils/productSheet.js";

const isTrue = (value) => String(value) === "true";

const sendExcel = (res, file, fileName) => {
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  res.send(file);
};

// POST /api/products/import (multipart: file)
//   dryRun = "true"       check only, nothing is saved
//   allowRepeat = "true"  import a lot sheet without service tags again
export const importProducts = asyncHandler(async (req, res) => {
  if (!req.file) throw httpError(400, "Please upload an Excel (.xlsx) or CSV file");
  const { dryRun, allowRepeat } = req.body || {};
  res.json(await importExcel(req.file, { dryRun: isTrue(dryRun), allowRepeat: isTrue(allowRepeat) }));
});

// GET /api/products/import/template[?format=lot] — the blank product sheet, or a blank supplier lot sheet
export const downloadImportTemplate = asyncHandler(async (req, res) => {
  if (req.query.format === "lot") sendExcel(res, await buildLotSheet(), "lot-sheet.xlsx");
  else sendExcel(res, await buildProductSheet(), "products-blank.xlsx");
});

// GET /api/products/export — all products in the product sheet's format, ready to edit and import again
export const exportProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({})
    .select("+importKey")
    .populate("category", "name")
    .sort({ createdAt: -1 })
    .lean();
  const rows = products.map((product) => ({
    ...product,
    ...tidyLotProduct(product),
    id: String(product._id),
    category: product.category?.name,
  }));
  sendExcel(res, await buildProductSheet(rows), `products-${new Date().toISOString().slice(0, 10)}.xlsx`);
});
