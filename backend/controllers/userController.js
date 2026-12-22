import bcrypt from "bcryptjs";
import User from "../models/userModels.js";
import asyncHandler from "../middlewares/asyncHandler.js";
import createToken, { clearToken } from "../utils/createToken.js";
import { httpError } from "../utils/httpError.js";

const MIN_PASSWORD_LENGTH = 6;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (user) => ({
  _id: user._id,
  username: user.username,
  email: user.email,
  isAdmin: user.isAdmin,
});

const normalizeEmail = (email) => String(email || "").trim();

// Emails are stored lowercase for new users; older accounts may keep their original casing.
const findByEmail = (email) => {
  const raw = normalizeEmail(email);
  return User.findOne({ email: { $in: [...new Set([raw, raw.toLowerCase()])] } });
};

const hashPassword = async (password) => bcrypt.hash(password, await bcrypt.genSalt(10));

// POST /api/users — public registration (never grants admin)
export const createUser = asyncHandler(async (req, res) => {
  const { username, email, password } = req.body;

  if (!username?.trim() || !email || !password) throw httpError(400, "Please fill all inputs");
  if (!EMAIL_RE.test(normalizeEmail(email))) throw httpError(400, "Please enter a valid email");
  if (String(password).length < MIN_PASSWORD_LENGTH) {
    throw httpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (await findByEmail(email)) throw httpError(400, "User already exists");

  const user = await User.create({
    username: username.trim(),
    email: normalizeEmail(email),
    password: await hashPassword(password),
  });

  createToken(res, user._id);
  res.status(201).json(publicUser(user));
});

// POST /api/users/auth
export const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw httpError(400, "Email and password are required");

  const user = await findByEmail(email);
  // Same message for unknown email and wrong password (no account enumeration)
  if (!user || !(await bcrypt.compare(String(password), user.password))) {
    throw httpError(401, "Invalid email or password");
  }

  createToken(res, user._id);
  res.json(publicUser(user));
});

// POST /api/users/logout
export const logoutCurrentUser = (req, res) => {
  clearToken(res);
  res.json({ message: "Logged out successfully" });
};

// GET /api/users (admin)
export const getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find({}).select("-password").sort({ createdAt: -1 }).lean();
  res.json(users);
});

// GET /api/users/profile
export const getCurrentUserProfile = asyncHandler(async (req, res) => {
  res.json(publicUser(req.user));
});

// PUT /api/users/profile
export const updateCurrentUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) throw httpError(404, "User not found");

  const { username, email, password, currentPassword } = req.body;

  if (username?.trim()) user.username = username.trim();
  if (email && normalizeEmail(email).toLowerCase() !== user.email.toLowerCase()) {
    if (!EMAIL_RE.test(normalizeEmail(email))) throw httpError(400, "Please enter a valid email");
    if (await findByEmail(email)) throw httpError(400, "Another account already uses this email");
    user.email = normalizeEmail(email);
  }

  if (password) {
    if (!currentPassword) throw httpError(400, "Current password is required to change password");
    if (!(await bcrypt.compare(String(currentPassword), user.password))) {
      throw httpError(401, "Incorrect current password");
    }
    if (String(password).length < MIN_PASSWORD_LENGTH) {
      throw httpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    user.password = await hashPassword(password);
  }

  const updated = await user.save();
  res.json(publicUser(updated));
});

// DELETE /api/users/:id (admin)
export const deleteUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("isAdmin").lean();
  if (!user) throw httpError(404, "User not found");
  if (user.isAdmin) throw httpError(400, "Cannot delete admin user");

  await User.deleteOne({ _id: user._id });
  res.json({ message: "User removed successfully" });
});

// GET /api/users/:id (admin)
export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("-password").lean();
  if (!user) throw httpError(404, "User not found");
  res.json(user);
});

// PUT /api/users/:id (admin) — passwords are never changed here
export const updateUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, "User not found");

  const { username, email, isAdmin } = req.body;
  if (username?.trim()) user.username = username.trim();
  if (email && normalizeEmail(email).toLowerCase() !== user.email.toLowerCase()) {
    if (await findByEmail(email)) throw httpError(400, "Another account already uses this email");
    user.email = normalizeEmail(email);
  }
  if (typeof isAdmin !== "undefined") {
    if (String(user._id) === String(req.user._id) && !isAdmin) {
      throw httpError(400, "You cannot remove your own admin access");
    }
    user.isAdmin = Boolean(isAdmin);
  }

  res.json(publicUser(await user.save()));
});
