// Supplier lot sheets: one row per unit, e.g. the "Lot GH153 Inventory" sheet:
//   Service Tag | New Lot | Make | Model | Full Specification | Online Price (INR) | Price
// Units with the same make, model and configuration become one product; its stock is the number of units.

import ExcelJS from "exceljs";
import { headingLookup } from "./excelCells.js";
import {
  defaultCategory,
  parseMake,
  productKey,
  productModel,
  productName,
  productSummary,
  productTitle,
} from "./productNaming.js";
import { brandFromText, parseFullSpecification } from "./productSpecs.js";

const COLUMNS = [
  { key: "serviceTag", header: "Service Tag", width: 14, aliases: ["servicetagno", "serialnumber"] },
  { key: "lot", header: "New Lot", width: 10, aliases: ["lot", "lotno", "lotnumber", "batch", "batchno"] },
  { key: "make", header: "Make", width: 14, required: true, aliases: ["brand", "company", "manufacturer"] },
  { key: "model", header: "Model", width: 26, required: true, aliases: ["modelname", "modelno"] },
  { key: "specification", header: "Full Specification", width: 90, required: true, aliases: ["specification", "specifications", "specs", "spec", "configuration", "config"] },
  { key: "originalPrice", header: "MRP", width: 12, aliases: ["listprice", "originalprice", "maximumretailprice"] },
  { key: "onlinePrice", header: "Online Price (INR)", width: 18, aliases: ["marketprice", "retailprice"] },
  { key: "price", header: "Price", width: 12, required: true, aliases: ["sellingprice", "offerprice", "ourprice", "rate"] },
  { key: "category", header: "Category", width: 14 },
  { key: "photos", header: "Photo", width: 40, multiple: true, aliases: ["photos", "image", "images", "imageurl", "imageurls", "imagelink", "photolink", "picture"] },
];
export const LOT_LOOKUP = headingLookup(COLUMNS);

const clean = (value) => (value === undefined || value === null ? "" : String(value).replace(/\s+/g, " ").trim());

/**
 * One lot-sheet row -> product fields, or { errors }. notes = parts of the specification that weren't recognised.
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
  const category = clean(row.category) || makeCategory || defaultCategory(row.make, model);
  const name = productName({ brand, line, model, ...specs });

  const { notes, ...fields } = specs;
  return {
    key: productKey(brand, model, specs),
    name,
    category,
    data: {
      ...fields,
      name,
      brand,
      model: productModel({ brand, line, model }),
      description: productSummary(productTitle({ brand, line, model }), specs),
    },
    notes,
  };
}

/** A service tag or serial number as stored: upper case, no spaces ("15ng tk4" -> "15NGTK4"). */
export const normalizeServiceTag = (value) => String(value ?? "").toUpperCase().replace(/\s+/g, "");

const SERVICE_TAG = /^(?=.*[A-Z])(?=.*\d)[A-Z0-9-]{5,15}$/; // letters and digits mixed, like Dell's "15NGTK4"

/**
 * True when a column's values look like one service tag per unit: nearly every unit has one, no two are the
 * same, and each mixes letters and digits. Finds the tag column when its "Service Tag" heading is missing or
 * was overwritten (a lot sheet had "3YPJNG4" as the heading).
 */
export function looksLikeServiceTags(values) {
  const tags = values.map(normalizeServiceTag);
  const filled = tags.filter(Boolean);
  if (filled.length < 2 || filled.length < tags.length * 0.9) return false;
  if (new Set(filled).size !== filled.length) return false;
  return filled.every((tag) => SERVICE_TAG.test(tag));
}

/*──────────────────────────────────────────────
  Writing a blank lot sheet
──────────────────────────────────────────────*/
const EXAMPLES = [
  {
    serviceTag: "EXAMPLE1",
    lot: "GH153",
    make: "Dell LT",
    model: "DC15250",
    specification:
      'i5 - 13th Gen 1334U | 16GB (1x16GB) | 512GB SSD | 15.6"FHD | Win 11 SL | Intel Graphics | 3 Yrs Wty | Platinum Silver',
    onlinePrice: 84990,
    price: 63743,
  },
  {
    serviceTag: "EXAMPLE2",
    lot: "GH153",
    make: "Inspiron LT",
    model: "Inspiron 14 Plus 7441",
    specification:
      'X Plus - SD Gen 64-100 | 16GB | 512GB SSD | 14"QHD+ Touch | Win 11 SL | Qualcomm Adreno GPU | 3 Yrs Wty | Ice Blue',
    onlinePrice: 122000,
    price: 91500,
  },
];

const HELP = [
  ["Service Tag", "One row per unit. Units already imported (same service tag) are not added to stock again."],
  ["New Lot", "Optional. Saved in the restocking history."],
  ["Make", 'Brand or product line + LT (laptop) or DT (desktop), e.g. "Dell LT", "Inspiron LT", "Dell Plus DT".'],
  ["Model", "e.g. DC15250, Inspiron 14 Plus 7441, Latitude 5320"],
  ["Full Specification", "Parts separated by |  in this order: Processor | RAM | SSD | Display | OS | Graphics | Warranty | Colour"],
  ["MRP", "Optional. The maker's MRP, shown struck through."],
  ["Online Price (INR)", "Optional. Price on other websites, shown for comparison."],
  ["Price", "Your selling price."],
  ["Category", "Optional. Empty = Laptops (LT) or Desktops (DT)."],
  ["Photo", "Optional. Paste a photo on the row, or a link to one."],
  [],
  ["How it works", "Units with the same make, model and specification become one product. Its stock = number of units."],
];

export async function buildLotSheet() {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Maheshwari Computer Services";
  const ws = wb.addWorksheet("Lot Inventory", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = COLUMNS.map(({ header, key, width }) => ({ header, key, width }));
  const headings = ws.getRow(1);
  headings.height = 22;
  headings.eachCell((cell, col) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLUMNS[col - 1].required ? "FFB91C1C" : "FF475569" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  EXAMPLES.forEach((row) => ws.addRow(row));

  const help = wb.addWorksheet("Instructions");
  help.columns = [
    { header: "Column", key: "column", width: 22 },
    { header: "What to enter", key: "text", width: 110 },
  ];
  help.getRow(1).font = { bold: true };
  HELP.forEach(([column, text]) => help.addRow({ column, text }));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
