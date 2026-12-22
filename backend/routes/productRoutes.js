import express from "express";
import formidable from "express-formidable";
import multer from "multer";
import {
  importProducts,
  downloadImportTemplate,
  exportProducts,
} from "../controllers/importController.js";
import {
  addProduct,
  updateProductDetails,
  removeProduct,
  fetchProducts,
  fetchProductById,
  fetchAllProducts,
  addProductReview,
  fetchTopProducts,
  fetchNewProducts,
  filterProducts,
  getProductEnums,
} from "../controllers/productController.js";
import { authenticate, authorizeAdmin, optionalAuth } from "../middlewares/authMiddleware.js";
import checkId from "../middlewares/checkId.js";
import { httpError } from "../utils/httpError.js";

const router = express.Router();
const admin = [authenticate, authorizeAdmin];

// Multipart product form (fields + image files) — parsed only after the admin check
const productForm = formidable({
  multiples: true,
  keepExtensions: true,
  maxFileSize: 10 * 1024 * 1024,
});

// Excel/CSV upload kept in memory (small files only)
const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(xlsx|csv)$/i.test(file.originalname);
    cb(ok ? null : httpError(400, "Only .xlsx or .csv files are allowed"), ok);
  },
});
const handleExcelUpload = (req, res, next) =>
  excelUpload.single("file")(req, res, (err) => next(err ? httpError(400, err.message) : undefined));

// Excel import / export (admin)
router.get("/import/template", ...admin, downloadImportTemplate);
router.post("/import", ...admin, handleExcelUpload, importProducts);
router.get("/export", ...admin, exportProducts);

// Collections
router.get("/enums", getProductEnums);
router.get("/allproducts", ...admin, fetchAllProducts);
router.get("/top", fetchTopProducts);
router.get("/new", fetchNewProducts);
router.post("/filtered-products", filterProducts);

router.route("/").get(fetchProducts).post(...admin, productForm, addProduct);

// Single product
router.post("/:id/reviews", checkId(), authenticate, addProductReview);
router
  .route("/:id")
  .all(checkId())
  .get(optionalAuth, fetchProductById)
  .put(...admin, productForm, updateProductDetails)
  .delete(...admin, removeProduct);

export default router;
