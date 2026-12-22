import { isValidObjectId } from "mongoose";
import { httpError } from "../utils/httpError.js";

// Rejects malformed :id params before they reach the database
const checkId = (param = "id") => (req, res, next) => {
  if (!isValidObjectId(req.params[param])) return next(httpError(400, `Invalid ${param}`));
  next();
};

export default checkId;
