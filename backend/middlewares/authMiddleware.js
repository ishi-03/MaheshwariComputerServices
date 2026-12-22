import jwt from "jsonwebtoken";
import User from "../models/userModels.js";
import asyncHandler from "./asyncHandler.js";
import { httpError } from "../utils/httpError.js";

const userFromToken = async (token) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  return User.findById(decoded.userId).select("-password").lean();
};

// Requires a valid auth cookie; sets req.user
export const authenticate = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.jwt;
  if (!token) throw httpError(401, "Not authorized, please log in");

  let user;
  try {
    user = await userFromToken(token);
  } catch (error) {
    throw httpError(401, error.name === "TokenExpiredError" ? "Session expired, please log in again" : "Not authorized, invalid token");
  }
  if (!user) throw httpError(401, "Not authorized, user not found");

  req.user = user;
  next();
});

// Sets req.user when a valid cookie is present, but never blocks the request.
// Used by public endpoints that show extra data to admins.
export const optionalAuth = async (req, res, next) => {
  const token = req.cookies?.jwt;
  if (token) {
    try {
      req.user = (await userFromToken(token)) || undefined;
    } catch {
      req.user = undefined;
    }
  }
  next();
};

export const authorizeAdmin = (req, res, next) => {
  if (req.user?.isAdmin) return next();
  next(httpError(403, "Not authorized as admin"));
};
