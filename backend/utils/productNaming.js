// Names, keys and short descriptions made from a product's specifications, shared by both Excel formats
// (the shop's product sheet and supplier lot sheets), so the same laptop always gets the same name.

import { KNOWN_BRANDS, brandFromText, shortProcessor, storageLabel } from "./productSpecs.js";

const clean = (value) => (value === undefined || value === null ? "" : String(value).replace(/\s+/g, " ").trim());

/** "Inspiron LT" -> { line: "Inspiron", category: "Laptops" }, "Dell Plus DT" -> { line: "Dell Plus", category: "Desktops" } */
export function parseMake(make) {
  const text = clean(make);
  const match = text.match(/^(.*?)\s*\b(LT|NB|DT|AIO)\b\.?$/i);
  if (!match) return { line: text, category: "" };
  const code = match[2].toUpperCase();
  return { line: clean(match[1]), category: code === "DT" || code === "AIO" ? "Desktops" : "Laptops" };
}

const DESKTOP_WORDS = /\b(all[\s-]?in[\s-]?one|aio|desktop|tower|optiplex|imac|mac\s?mini)\b/i;

/** Category when the sheet does not name one: "Desktops" for All-in-Ones and towers, otherwise "Laptops". */
export const defaultCategory = (make, model) => (DESKTOP_WORDS.test(`${make} ${model}`) ? "Desktops" : "Laptops");

/**
 * What the Brand cell of a product sheet means. Suppliers' "Make" texts work too:
 * "dell" -> { brand: "Dell" }, "Alienware LT" -> { brand: "Dell", line: "Alienware", category: "Laptops" }
 */
export function parseBrand(value) {
  const { line, category } = parseMake(value);
  const known = brandFromText(line);
  const brand = KNOWN_BRANDS.includes(known) ? known : line;
  return { brand, line: line.toLowerCase() === brand.toLowerCase() ? "" : line, category };
}

/**
 * Model text for the product name: spaces tidied, notes in brackets and the words "Laptop"/"Notebook" dropped
 * ("XPS 14 Laptop 2026 (Earlier Dell Premium)" -> "XPS 14 2026").
 */
function modelForName(model) {
  let text = clean(model);
  if ((text.match(/\(/g) || []).length > (text.match(/\)/g) || []).length) text += ")"; // "(Earlier Dell Premium"
  return clean(text.replace(/\s*\([^)]*\)/g, "").replace(/\b(laptop|notebook)\b/gi, "")) || clean(model);
}

// Graphics cards (as opposed to graphics built into the processor)
const GRAPHICS_CARDS = [
  /\b(?:rtx|gtx)\s*a?\d{3,4}(?:\s?(?:ti|super))?\b/i, // RTX 5060, GTX 1650, RTX A1000
  /\bmx\s?\d{3}[a-z]?\b/i, // MX 570A
  /\bradeon\s+rx\s*\d{3,4}[a-z]*\b/i, // Radeon RX 7600S
  /\bquadro\s+\w+\b/i,
];

/** "NVIDIA GeForce RTX 5060 8GB GDDR7" -> "RTX 5060 8GB"; built-in graphics -> "" */
export function graphicsCard(graphics) {
  const text = clean(graphics);
  for (const pattern of GRAPHICS_CARDS) {
    const match = text.match(pattern);
    if (!match) continue;
    const card = match[0].replace(/^(rtx|gtx|mx)\s*/i, (m, kind) => (kind.toLowerCase() === "mx" ? "MX" : `${kind.toUpperCase()} `));
    const memory = text.match(/(\d+)\s*GB\b/i);
    return memory ? `${card} ${memory[1]}GB` : card;
  }
  return "";
}

const startsWith = (text, start) => text.toLowerCase().startsWith(start.toLowerCase());

/** Brand, line and model without the configuration: ("Dell", "Alienware", "DA15265") -> "Dell Alienware DA15265" */
export function productTitle({ brand, line, model }) {
  const modelName = modelForName(model);
  const title = line && !startsWith(modelName, line) ? `${line} ${modelName}` : modelName;
  return brand && !startsWith(title, brand) ? `${brand} ${title}` : title;
}

/** The model as shown in its own field, i.e. the title without the brand: "Alienware DA15265" */
export function productModel({ brand, line, model }) {
  const title = productTitle({ brand, line, model });
  return (brand && startsWith(title, `${brand} `) ? title.slice(brand.length + 1).trim() : title) || clean(model);
}

/** "Dell Inspiron 14 Plus 7441 (Snapdragon X Plus X1P-64-100, 16GB, 512GB SSD, Touch) – Ice Blue" */
export function productName({ brand, line, model, processor, RAM, storage, graphics, s_type, color }) {
  const title = productTitle({ brand, line, model });
  const config = [
    shortProcessor(processor),
    RAM && `${RAM}GB`,
    storage && `${storageLabel(storage)} SSD`,
    graphicsCard(graphics),
    s_type === "Touch" && "Touch",
  ].filter(Boolean);
  const name = config.length ? `${title} (${config.join(", ")})` : title;
  return color ? `${name} – ${color}` : name;
}

// Lower case letters and digits only, so spacing and punctuation differences don't matter
const keyPart = (value) => clean(value).toLowerCase().replace(/[^a-z0-9.+]/g, "");

/** Same make, model and configuration -> same key, in this sheet and in later ones. */
export function productKey(brand, model, specs) {
  return [
    brand, modelForName(model), specs.processor, specs.RAM, specs.storage, specs.screenSize, specs.display,
    specs.s_type, specs.graphics, specs.os, specs.color,
  ]
    .map(keyPart)
    .join("|");
}

/** Short description made from the specifications, used when none was written. */
export function productSummary(title, specs) {
  const display = [specs.screenSize && `${specs.screenSize}"`, specs.display, specs.s_type === "Touch" && "touch"]
    .filter(Boolean)
    .join(" ");
  const parts = [
    specs.processor,
    specs.RAM && `${specs.RAM}GB RAM`,
    specs.storage && `${storageLabel(specs.storage)} SSD`,
    display && `${display} display`,
    specs.graphics,
    specs.os,
  ].filter(Boolean);
  const warranty = specs.warranty ? ` ${specs.warranty} warranty.` : "";
  return `${title} with ${parts.join(", ")}.${warranty}`;
}

/** The description of a product whose description nobody wrote. */
export const autoDescription = (product) =>
  productSummary(productTitle({ brand: product.brand, model: product.model || product.name }), product);

export const nameKey = (name) => clean(name).toLowerCase();

/**
 * Configurations that only differ in screen or OS would get the same name: the difference is added to it.
 * groups = [{ name, named, data }], changed in place; names written in the sheet (`named`) are left alone.
 * takenNames = name keys of other products.
 */
export function makeNamesUnique(groups, takenNames = new Set()) {
  const byName = new Map();
  for (const group of groups) {
    if (group.named) continue;
    const key = nameKey(group.name);
    byName.set(key, [...(byName.get(key) || []), group]);
  }
  for (const [key, list] of byName) {
    if (list.length < 2 && !takenNames.has(key)) continue;
    const used = new Set();
    list.forEach((group, i) => {
      const { screenSize, display, os } = group.data;
      const difference = [screenSize && `${screenSize}"`, display, os].filter(Boolean).join(" ");
      let name = `${group.name} (${difference})`;
      if (!difference || used.has(nameKey(name))) name = `${group.name} #${i + 1}`;
      used.add(nameKey(name));
      group.name = name;
      group.data.name = name;
    });
  }
}
