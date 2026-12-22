import express from "express";
import {
  createCategory,
  updateCategory,
  removeCategory,
  listCategory,
  readCategory,
} from "../controllers/categoryController.js";
import { authenticate, authorizeAdmin } from "../middlewares/authMiddleware.js";
import checkId from "../middlewares/checkId.js";

const router = express.Router();
const admin = [authenticate, authorizeAdmin];

router.post("/", ...admin, createCategory);
router.get("/categories", listCategory);

router
  .route("/:categoryId")
  .all(checkId("categoryId"))
  .get(readCategory)
  .put(...admin, updateCategory)
  .delete(...admin, removeCategory);

export default router;
