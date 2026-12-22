import express from "express";
import {
  restockProduct,
  getAllRestockHistory,
  updateRestock,
  deleteRestock,
} from "../controllers/restockController.js";
import { authenticate, authorizeAdmin } from "../middlewares/authMiddleware.js";
import checkId from "../middlewares/checkId.js";

const router = express.Router();

router.use(authenticate, authorizeAdmin);

router.post("/", restockProduct);
router.get("/all", getAllRestockHistory);
router.route("/:id").all(checkId()).put(updateRestock).delete(deleteRestock);

export default router;
