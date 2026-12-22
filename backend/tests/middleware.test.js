import { test } from "node:test";
import assert from "node:assert/strict";
import { errorHandler, notFound } from "../middlewares/errorMiddleware.js";
import checkId from "../middlewares/checkId.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import { authorizeAdmin } from "../middlewares/authMiddleware.js";
import { httpError } from "../utils/httpError.js";

const mockRes = () => {
  const res = { statusCode: 200, headers: {}, body: undefined };
  res.status = (code) => ((res.statusCode = code), res);
  res.json = (body) => ((res.body = body), res);
  res.set = (k, v) => ((res.headers[k] = v), res);
  return res;
};
const req = { method: "GET", originalUrl: "/api/test", ip: "1.2.3.4", baseUrl: "/api", path: "/test" };

const handle = (err) => {
  const res = mockRes();
  const original = console.error;
  console.error = () => {}; // 5xx errors are logged; keep test output clean
  try {
    errorHandler(err, req, res, () => {});
  } finally {
    console.error = original;
  }
  return res;
};

test("errorHandler: HttpError status and message", () => {
  const res = handle(httpError(403, "Not authorized as admin"));
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.message, "Not authorized as admin");
  assert.equal(res.body.stack, undefined); // no stack for expected 4xx errors
});

test("errorHandler: Mongoose errors become 400s", () => {
  assert.equal(handle(Object.assign(new Error("x"), { name: "CastError", path: "_id" })).body.message, "Invalid _id");
  const validation = Object.assign(new Error("x"), {
    name: "ValidationError",
    errors: { brand: { message: "`Nokia` is not a valid enum value for path `brand`." } },
  });
  const res = handle(validation);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /Nokia/);
  assert.equal(handle(Object.assign(new Error("dup"), { code: 11000, keyValue: { email: "a" } })).body.message, "email already exists");
});

test("errorHandler: unexpected errors are 500 and hidden in production", () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const res = handle(new Error("db password is wrong"));
    assert.equal(res.statusCode, 500);
    assert.equal(res.body.message, "Something went wrong. Please try again.");
    assert.equal(res.body.stack, undefined);
  } finally {
    process.env.NODE_ENV = previous;
  }
});

test("notFound: 404 with the route in the message", () => {
  const res = mockRes();
  let forwarded;
  notFound(req, res, (err) => (forwarded = err));
  assert.equal(res.statusCode, 404);
  assert.match(forwarded.message, /GET \/api\/test/);
});

test("checkId: rejects malformed ids with 400", () => {
  let error = "unset";
  checkId()({ params: { id: "123" } }, mockRes(), (err) => (error = err));
  assert.equal(error.status, 400);
  checkId()({ params: { id: "6b28e3c5118b6df1d84fe4bd" } }, mockRes(), (err) => (error = err));
  assert.equal(error, undefined);
});

test("authorizeAdmin: only admins pass", () => {
  let error = "unset";
  authorizeAdmin({ user: { isAdmin: false } }, mockRes(), (err) => (error = err));
  assert.equal(error.status, 403);
  authorizeAdmin({ user: { isAdmin: true } }, mockRes(), (err) => (error = err));
  assert.equal(error, undefined);
});

test("rateLimit: blocks after max requests in the window", () => {
  const limiter = rateLimit({ windowMs: 60000, max: 2 });
  const results = [1, 2, 3].map(() => {
    const res = mockRes();
    let passed = false;
    limiter(req, res, () => (passed = true));
    return { passed, status: res.statusCode };
  });
  assert.deepEqual(results.map((r) => r.passed), [true, true, false]);
  assert.equal(results[2].status, 429);
});
