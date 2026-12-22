import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeRam, normalizeStorage, parseFullSpecification } from "../utils/productSpecs.js";
import { productFromLotRow } from "../utils/lotSheet.js";

// Specification texts in the format of the supplier lot sheets
const SPEC = {
  intel: 'i5 - 13th Gen 1334U | 16GB (1x16GB) | 512GB SSD | 15.6"FHD | Win 11 SL | Intel Graphics | 3 Yrs Wty | Platinum Silver Plastic',
  ultraTouch: 'i5 - 11th Gen 1145G7 | 16GB (1x16GB) | 256GB SSD | 13.3"FHD Touch | Win 11 Pro | Intel Iris XE | 3 Yrs Wty | Carbon Fiber',
  ryzenAi: "R5-AI -340 | 16GB 7500MT/s | 512GB SSD | 16 FHD+ | Win 11 SL | AMD Radeon 840M Graphics | 3 Yrs Wty | Ice Blue",
  gaming: '7 - Core Gen 240H | 16GB (2X8GB) | 1TB SSD | 16"WQXGA | Win 11 SL | NVIDIA GeForce RTX 5060 8GB GDDR7 | 3 Yrs Wty | Interstellar Indigo',
  snapdragon: 'X Plus - SD Gen 64-100 | 16GB | 512GB SSD | 14"QHD+ Touch | Win 11 SL | Qualcomm Adreno GPU | 3 Yrs Wty | Ice Blue',
};

test("normalizeRam / normalizeStorage: GB numbers from shop shorthand", () => {
  assert.equal(normalizeRam("16GB (2X8GB)"), "16");
  assert.equal(normalizeRam("2x8GB"), "16");
  assert.equal(normalizeStorage("1TB"), "1024");
  assert.equal(normalizeStorage("512GH"), "512"); // typo seen in a real sheet
});

test("parseFullSpecification: reads every part of the spec text", () => {
  assert.deepEqual(
    (({ processor, RAM, storage, screenSize, display, s_type, os, graphics, warranty, color }) => ({
      processor, RAM, storage, screenSize, display, s_type, os, graphics, warranty, color,
    }))(parseFullSpecification(SPEC.intel)),
    {
      processor: "Intel Core i5-1334U (13th Gen)",
      RAM: "16",
      storage: "512",
      screenSize: "15.6",
      display: "FHD",
      s_type: "Non-Touch",
      os: "Windows 11 Home",
      graphics: "Intel Graphics",
      warranty: "3 Years",
      color: "Platinum Silver Plastic",
    }
  );
});

test("parseFullSpecification: processor shorthand, touch, OS and 1TB", () => {
  const touch = parseFullSpecification(SPEC.ultraTouch);
  assert.equal(touch.s_type, "Touch");
  assert.equal(touch.os, "Windows 11 Pro");
  assert.equal(touch.graphics, "Intel Iris Xe");

  assert.equal(parseFullSpecification(SPEC.ryzenAi).processor, "AMD Ryzen AI 5 340");
  assert.equal(parseFullSpecification(SPEC.snapdragon).processor, "Qualcomm Snapdragon X Plus X1P-64-100");

  const gaming = parseFullSpecification(SPEC.gaming);
  assert.equal(gaming.processor, "Intel Core 7 240H");
  assert.equal(gaming.storage, "1024");
  assert.equal(gaming.display, "WQXGA");
});

test("productFromLotRow: name, brand and category from Make and Model", () => {
  const laptop = productFromLotRow({ make: "Inspiron LT", model: "Inspiron 7441", specification: SPEC.snapdragon });
  assert.equal(laptop.name, "Dell Inspiron 7441 (Snapdragon X Plus X1P-64-100, 16GB, 512GB SSD, Touch) – Ice Blue");
  assert.equal(laptop.category, "Laptops");
  assert.equal(laptop.data.brand, "Dell");

  const gaming = productFromLotRow({ make: "Alienware LT", model: "AC16250", specification: SPEC.gaming });
  assert.equal(gaming.name, "Dell Alienware AC16250 (Core 7 240H, 16GB, 1TB SSD, RTX 5060 8GB) – Interstellar Indigo");

  const aio = productFromLotRow({ make: "Dell Plus DT", model: "EC27250 All-in-One", specification: SPEC.intel });
  assert.equal(aio.category, "Desktops");
});

test("productFromLotRow: the same model written two ways is one product", () => {
  const spec = 'U7 - Ultra Gen 355 | 32GB | 1TB SSD | 14"OLED Touch | Win 11 SL | Intel Arc Graphics | 3 Yrs Wty | Graphite';
  const a = productFromLotRow({ make: "Dell LT", model: "XPS 14 2026 (Earlier Dell Premium)", specification: spec });
  const b = productFromLotRow({ make: "Dell LT", model: "XPS 14 Laptop 2026 (Earlier Dell Premium", specification: spec });
  assert.equal(a.key, b.key);
  assert.equal(a.name, "Dell XPS 14 2026 (Ultra 7 355, 32GB, 1TB SSD, Touch) – Graphite");

  // A different graphics card or colour is a different product
  const other = productFromLotRow({ make: "Dell LT", model: "XPS 14 2026", specification: spec.replace("Graphite", "Platinum") });
  assert.notEqual(a.key, other.key);
});

test("productFromLotRow: reports what is missing", () => {
  assert.deepEqual(productFromLotRow({ make: "Dell LT", model: "DC15250", specification: "" }).errors, [
    "Full Specification is empty",
  ]);
  assert.deepEqual(productFromLotRow({ make: "Dell LT", model: "DC15250", specification: "Pentium | 512GB SSD" }).errors, [
    "RAM not found in Full Specification",
  ]);
});
