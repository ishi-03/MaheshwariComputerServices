import express from "express";

const router = express.Router();

// Public Razorpay key id (the secret never leaves the server)
router.get("/razorpay", (req, res) => {
  res.set("Cache-Control", "public, max-age=3600");
  res.json({ key: process.env.RAZORPAY_KEY_ID });
});

export default router;
