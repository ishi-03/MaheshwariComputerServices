import os from "os";
import express from "express";
import multer from "multer";
import asyncHandler from "../middlewares/asyncHandler.js";
import { authenticate, authorizeAdmin } from "../middlewares/authMiddleware.js";
import { uploadImages } from "../utils/cloudinaryImages.js";
import { httpError } from "../utils/httpError.js";

const router = express.Router();

const MAX_FILES = 5;
const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 10 * 1024 * 1024, files: MAX_FILES },
  fileFilter: (req, file, cb) => {
    const ok = file.mimetype?.startsWith("image/");
    cb(ok ? null : httpError(400, "Only image files are allowed"), ok);
  },
});

const handleImages = (req, res, next) =>
  upload.array("images", MAX_FILES)(req, res, (err) => next(err ? httpError(400, err.message) : undefined));

// POST /api/upload (admin) — images[] -> Cloudinary
router.post(
  "/",
  authenticate,
  authorizeAdmin,
  handleImages,
  asyncHandler(async (req, res) => {
    if (!req.files?.length) throw httpError(400, "No images uploaded");

    const images = await uploadImages(req.files.map((f) => f.path));
    res.json({ message: "Images uploaded to Cloudinary successfully", images });
  })
);

export default router;
