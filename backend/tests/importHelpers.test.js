import { test } from "node:test";
import assert from "node:assert/strict";
import { priceNotes, tidyLotProduct } from "../services/importHelpers.js";

test("tidyLotProduct: corrects what earlier lot imports stored, and nothing else", () => {
  const repeated =
    "Model: AC16250\nProcessor: Intel Core 5 210H\nMemory: 16GB (2X8GB)\n\nSpecification: 5 - Core Gen 210H | 16GB (2X8GB)";

  assert.deepEqual(tidyLotProduct({ importKey: "k", originalPrice: 131990, detailedDescription: repeated }), {
    onlinePrice: 131990,
    originalPrice: 0,
    detailedDescription: "",
  });
  // Saved once from the edit page, which sends Windows line ends; its prices were corrected already
  assert.deepEqual(
    tidyLotProduct({ importKey: "k", originalPrice: 165000, onlinePrice: 131990, detailedDescription: repeated.replace(/\n/g, "\r\n") }),
    { detailedDescription: "" }
  );
  assert.deepEqual(tidyLotProduct({ importKey: "k", onlinePrice: 5, detailedDescription: "Model: as good as new.\n\nComes with a bag." }), {});
  assert.deepEqual(tidyLotProduct({ originalPrice: 95000, detailedDescription: repeated }), {}); // not from a lot sheet
});

test("priceNotes: only prices that look wrong", () => {
  assert.deepEqual(priceNotes({ price: 50, originalPrice: 90, onlinePrice: 70 }), []);
  assert.deepEqual(priceNotes({ price: 50, originalPrice: 0 }), []);
  assert.equal(priceNotes({ price: 0 }).length, 1);
  assert.equal(priceNotes({ price: 50, originalPrice: 40, onlinePrice: 45 }).length, 2);
});
