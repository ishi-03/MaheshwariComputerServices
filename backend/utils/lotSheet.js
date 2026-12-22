// Supplier lot sheets: one row per unit, e.g. the "Lot GH153 Inventory" sheet:
//   Service Tag | New Lot | Make | Model | Full Specification | Online Price (INR) | Price
// Units with the same make, model and configuration become one product; its stock is the number of units.

import {
  brandFromText,
  parseFullSpecification,
  shortProcessor,
  storageLabel,
} from "./productSpecs.js";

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

/** "Dell Inspiron 14 Plus 7441 (Snapdragon X Plus X1P-64-100, 16GB, 512GB SSD, Touch) – Ice Blue" */
export function lotProductName({ brand, line, model, processor, RAM, storage, graphics, s_type, color }) {
  const modelName = modelForName(model);
  let base = line && !modelName.toLowerCase().startsWith(line.toLowerCase()) ? `${line} ${modelName}` : modelName;
  if (brand && !base.toLowerCase().startsWith(brand.toLowerCase())) base = `${brand} ${base}`;
  const config = [
    shortProcessor(processor),
    RAM && `${RAM}GB`,
    storage && `${storageLabel(storage)} SSD`,
    graphicsCard(graphics),
    s_type === "Touch" && "Touch",
  ].filter(Boolean);
  const name = config.length ? `${base} (${config.join(", ")})` : base;
  return color ? `${name} – ${color}` : name;
}

// Lower case letters and digits only, so spacing and punctuation differences don't matter
const keyPart = (value) => clean(value).toLowerCase().replace(/[^a-z0-9.+]/g, "");

/** Same make, model and configuration -> same key, in this sheet and in later ones. */
export function lotProductKey(brand, model, specs) {
  return [
    brand, modelForName(model), specs.processor, specs.RAM, specs.storage, specs.screenSize, specs.display,
    specs.s_type, specs.graphics, specs.os, specs.color,
  ]
    .map(keyPart)
    .join("|");
}

/** Short summary for cards and search results. */
function summary(title, specs) {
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

/** Specification list shown on the product page. */
function specificationList(model, specs, fullSpecification) {
  const display = [specs.screenSize && `${specs.screenSize}"`, specs.display, specs.s_type === "Touch" && "Touch"]
    .filter(Boolean)
    .join(" ");
  const lines = [
    ["Model", model],
    ["Processor", specs.processor],
    ["Memory", specs.ramText || (specs.RAM && `${specs.RAM}GB`)],
    ["Storage", specs.storage && `${storageLabel(specs.storage)} SSD`],
    ["Display", display],
    ["Graphics", specs.graphics],
    ["Operating system", specs.os],
    ["Warranty", specs.warranty],
    ["Colour", specs.color],
  ].filter(([, value]) => value);
  return [...lines.map(([label, value]) => `${label}: ${value}`), "", `Specification: ${clean(fullSpecification)}`].join("\n");
}

/**
 * One lot-sheet row -> product fields, or { errors }.
 * row = { make, model, specification, category }
 */
export function productFromLotRow(row) {
  const errors = [];
  const model = clean(row.model);
  const { line, category: makeCategory } = parseMake(row.make);
  if (!model) errors.push("Model is empty");
  if (!clean(row.specification)) errors.push("Full Specification is empty");

  const specs = parseFullSpecification(row.specification);
  if (row.specification && !specs.processor) errors.push("Processor not found in Full Specification");
  if (row.specification && !specs.RAM) errors.push("RAM not found in Full Specification");
  if (row.specification && !specs.storage) errors.push("Storage (SSD) not found in Full Specification");
  if (errors.length) return { errors };

  const brand = brandFromText(`${line} ${model}`) || "Other";
  const category =
    clean(row.category) || makeCategory || (DESKTOP_WORDS.test(`${row.make} ${model}`) ? "Desktops" : "Laptops");
  const name = lotProductName({ brand, line, model, ...specs });
  const title = lotProductName({ brand, line, model }); // without the configuration

  const { ramText, notes, ...fields } = specs; // eslint-disable-line no-unused-vars
  return {
    key: lotProductKey(brand, model, specs),
    name,
    category,
    data: {
      ...fields,
      name,
      brand,
      model: clean(model),
      description: summary(title, specs),
      detailedDescription: specificationList(clean(model), specs, row.specification),
    },
    notes,
  };
}
