// Load backend/.env before any other module reads process.env
import "./config/env.js";

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import mongoose from "mongoose";

import connectDB from "./config/db.js";
import { notFound, errorHandler } from "./middlewares/errorMiddleware.js";
import userRoutes from "./routes/userRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import restockRoutes from "./routes/restockRoutes.js";
import configRoutes from "./routes/configRoutes.js";

const isProduction = process.env.NODE_ENV === "production";
const port = process.env.PORT || 5000;
const rootDir = fileURLToPath(new URL("..", import.meta.url)); // project root, whatever the working folder

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set");
  process.exit(1);
}

const app = express();

// Behind Render/Heroku's proxy: correct client IP (rate limiting) and protocol
app.set("trust proxy", 1);

/* ───────────── Security & transport ───────────── */
app.use(
  helmet({
    contentSecurityPolicy: false, // SPA uses Razorpay, Cloudinary, Google Fonts/Maps
    crossOriginResourcePolicy: { policy: "cross-origin" }, // API is called from another domain
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" }, // Razorpay checkout
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    strictTransportSecurity: isProduction ? { maxAge: 15552000, includeSubDomains: false } : false,
  })
);
app.use(compression());

const allowedOrigins = new Set([
  "https://www.refurbbazar.com",
  "https://refurbbazar.com",
  "https://wholesalefrontend-w0sm.onrender.com", // the website's own Render static site
  "http://localhost:3000",
  "http://localhost:5173",
  ...(process.env.CORS_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
]);
const isLocalDevOrigin = (origin) => !isProduction && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
// When this server also serves the built website (e.g. opened at the Render address), the browser sends
// that address as Origin on POST/PUT requests. Pages on the server's own host are always allowed.
const isOwnHost = (origin, req) => {
  try {
    return new URL(origin).host === req.get("host");
  } catch {
    return false;
  }
};

const corsOptions = {
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  credentials: true,
  exposedHeaders: ["Content-Disposition"],
  maxAge: 86400, // let browsers cache preflight responses
};

app.use(
  cors((req, callback) => {
    const origin = req.get("origin");
    const allowed = !origin || allowedOrigins.has(origin) || isLocalDevOrigin(origin) || isOwnHost(origin, req);
    callback(allowed ? null : new Error("Not allowed by CORS"), { ...corsOptions, origin: allowed });
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

/* ───────────── API ───────────── */
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/users", userRoutes);
app.use("/api/category", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/restock", restockRoutes);
app.use("/api/config", configRoutes);
app.use("/api", notFound);

/* ───────────── Static files ───────────── */
app.use("/uploads", express.static(path.join(rootDir, "uploads"), { maxAge: "7d" }));

const clientDist = path.join(rootDir, "client", "dist");
if (isProduction && fs.existsSync(path.join(clientDist, "index.html"))) {
  // Hashed build assets never change -> cache for a year
  app.use("/assets", express.static(path.join(clientDist, "assets"), { maxAge: "1y", immutable: true }));
  app.use(express.static(clientDist, { maxAge: "1h", index: false }));
  app.get("*", (req, res) =>
    res.sendFile(path.join(clientDist, "index.html"), { headers: { "Cache-Control": "no-cache" } })
  );
} else {
  app.get("/", (req, res) => res.send("API is running..."));
}

app.use(notFound);
app.use(errorHandler);

/* ───────────── Start ───────────── */
connectDB();
const server = app.listen(port, () => console.log(`Server running on port: ${port}`));
server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use by another program. Stop it, or set a different PORT in backend/.env`);
    process.exit(1);
  }
  throw err;
});

const shutdown = (signal) => {
  console.log(`${signal} received, shutting down`);
  server.close(() => {
    mongoose.connection.close(false).finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => console.error("Unhandled rejection:", reason));
