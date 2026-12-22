import { test } from "node:test";
import assert from "node:assert/strict";
import { calcPrices } from "../controllers/orderController.js";
import { publicIdFromUrl } from "../utils/cloudinaryImages.js";
import { mapWithConcurrency } from "../utils/concurrency.js";
import { HttpError, httpError } from "../utils/httpError.js";

test("calcPrices: free shipping above 100, 15% tax, rounded to paise", () => {
  assert.deepEqual(calcPrices([{ price: 20999, qty: 2 }]), {
    itemsPrice: 41998,
    shippingPrice: 0,
    taxPrice: 6299.7,
    totalPrice: 48297.7,
  });
  assert.deepEqual(calcPrices([{ price: 50, qty: 1 }]), {
    itemsPrice: 50,
    shippingPrice: 10,
    taxPrice: 7.5,
    totalPrice: 67.5,
  });
});

test("publicIdFromUrl: handles version, transformations and nested folders", () => {
  const base = "https://res.cloudinary.com/demo/image/upload";
  assert.equal(publicIdFromUrl(`${base}/v1712345/products/abc.jpg`), "products/abc");
  assert.equal(publicIdFromUrl(`${base}/f_auto,q_auto,w_480/v1712345/products/abc.webp`), "products/abc");
  assert.equal(publicIdFromUrl(`${base}/products/sub/abc.png`), "products/sub/abc");
  assert.equal(publicIdFromUrl("https://example.com/a.jpg"), null);
  assert.equal(publicIdFromUrl(undefined), null);
});

test("mapWithConcurrency: keeps order and never exceeds the limit", async () => {
  let running = 0;
  let peak = 0;
  const result = await mapWithConcurrency([5, 1, 4, 2, 3], 2, async (n) => {
    running += 1;
    peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, n * 2));
    running -= 1;
    return n * 10;
  });
  assert.deepEqual(result, [50, 10, 40, 20, 30]);
  assert.equal(peak, 2);
  assert.deepEqual(await mapWithConcurrency([], 4, async () => 1), []);
});

test("httpError carries a status", () => {
  const err = httpError(404, "Not here");
  assert.ok(err instanceof HttpError);
  assert.equal(err.status, 404);
  assert.equal(err.message, "Not here");
});
