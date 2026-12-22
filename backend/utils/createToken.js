import jwt from "jsonwebtoken";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// Frontend and API live on different domains in production, so the auth cookie
// must be SameSite=None + Secure there. Browsers reject that combination on
// plain-http localhost, so development uses Lax.
export const authCookieOptions = () => {
  const production = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? "none" : "lax",
    path: "/",
  };
};

const createToken = (res, userId) => {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "30d" });
  res.cookie("jwt", token, { ...authCookieOptions(), maxAge: THIRTY_DAYS_MS });
  return token;
};

export const clearToken = (res) => {
  // Must use the same attributes as when the cookie was set, otherwise
  // cross-site browsers ignore the clearing Set-Cookie header.
  res.clearCookie("jwt", authCookieOptions());
};

export default createToken;
