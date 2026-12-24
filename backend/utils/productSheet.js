// The shop's Excel format: one row per product, with prices, quantity, photos and specifications in their
// own columns. The blank sheet, "Download my products" and the import all use the columns below, so a
// downloaded sheet can always be edited and uploaded again.

import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { columnLetter, headingLookup, isExcelError, norm, toNumber } from "./excelCells.js";
import { autoDescription, defaultCategory, parseBrand, productKey, productModel, productName } from "./productNaming.js";
import {
  COMMON_VALUES,
  FIXED_VALUES,
  normalizeGraphics,
  normalizeOs,
  normalizeProcessor,
  normalizeRam,
  normalizeStorage,
  normalizeWarranty,
  parseDisplay,
  storageLabel,
} from "./productSpecs.js";

const PHOTO_COLUMNS = 4;
const EXAMPLE_PHOTO = fileURLToPath(new URL("../assets/example-photo.png", import.meta.url));

const ramLabel = (gb) => (gb ? `${gb}GB` : "");
const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
// "3 Yrs Wty" -> "3 Years"; longer texts ("1 Year Dell onsite") are kept as written
const tidyWarranty = (text) => (/^\d+\s*[a-z]+\.?\s*(wty|warranty)?$/i.test(text) ? normalizeWarranty(text) : text);

/** The name made from the specifications, used when its cell is empty. */
const autoName = (product) => (product.model ? productName({ ...product, line: "" }) : "");

/*──────────────────────────────────────────────
  Columns
    type:    "money" (whole rupees), "count" (whole number), "number"; otherwise text
    choices: the only values allowed;  suggest: dropdown values, others are fine too
    write:   (value, product) -> what a downloaded sheet shows
    help:    [what to write, example, where the website shows it]
──────────────────────────────────────────────*/
export const SECTIONS = [
  {
    title: "1. PRODUCT",
    color: "0F172A",
    tint: "E2E8F0",
    columns: [
      { key: "brand", header: "Brand", width: 14, required: true, aliases: ["make", "company", "manufacturer"], suggest: COMMON_VALUES.brand, help: ["Company ka naam", "Dell", "Product card aur brand filter"] },
      { key: "model", header: "Model", width: 28, required: true, aliases: ["modelname", "modelno"], help: ["Laptop ka model", "Latitude 5320", "Product ka naam"] },
      { key: "color", header: "Colour", width: 16, aliases: ["color"], suggest: COMMON_VALUES.color, help: ["Rang", "Carbon Black", "Product card aur product page"] },
      { key: "category", header: "Category", width: 13, suggest: ["Laptops", "Desktops"], help: ["Laptops ya Desktops. Khaali = Laptops", "Laptops", "Category filter"] },
    ],
  },
  {
    title: "2. PRICE (₹)",
    color: "B91C1C",
    tint: "FEE2E2",
    columns: [
      { key: "originalPrice", header: "MRP", width: 13, type: "money", aliases: ["originalprice", "listprice", "maximumretailprice"], help: ["Company ka MRP", "95000", "Kata hua dikhta hai"] },
      { key: "onlinePrice", header: "Online Price", width: 13, type: "money", aliases: ["marketprice", "amazonprice", "flipkartprice"], help: ["Amazon / Flipkart jaisi site par price", "70000", "Kata hua dikhta hai, aur \"You save\" isi se banta hai"] },
      { key: "price", header: "Our Price", width: 13, type: "money", required: true, aliases: ["price", "sellingprice", "saleprice", "sp", "offerprice", "rate"], help: ["Aapka price, jo customer dega", "52500", "Sabse bada price"] },
    ],
  },
  {
    title: "3. STOCK",
    color: "047857",
    tint: "D1FAE5",
    columns: [
      { key: "stock", header: "Quantity", width: 13, type: "count", required: true, aliases: ["qty", "stock", "stockqty", "units"], help: ["Abhi total kitne piece hain", "5", "\"5 in stock\" ya \"Only 2 left\""] },
    ],
  },
  {
    title: "4. PHOTOS",
    color: "4338CA",
    tint: "E0E7FF",
    columns: [
      {
        key: "photos",
        header: "Photo",
        width: 17,
        multiple: true,
        aliases: ["photos", "image", "images", "imageurl", "imageurls", "imagelink", "imagelinks", "photolink", "photolinks", "picture", "pictures"],
        help: ["Cell par click karke photo paste kijiye (Ctrl+V). Google Drive ya kisi site ka photo link bhi chalega", "(photo)", "Photo 1 = main photo, baaki product page par"],
      },
    ],
  },
  {
    title: "5. SPECIFICATIONS",
    color: "334155",
    tint: "F1F5F9",
    columns: [
      { key: "processor", header: "Processor", width: 28, required: true, aliases: ["cpu"], read: normalizeProcessor, help: ["Processor ka poora naam", "Intel Core i5-1145G7", "Card, product page aur filter"] },
      { key: "RAM", header: "RAM", width: 10, required: true, aliases: ["memory"], suggest: COMMON_VALUES.RAM.map(ramLabel), write: ramLabel, help: ["RAM", "16GB", "Card, product page aur filter"] },
      { key: "storage", header: "SSD", width: 10, required: true, aliases: ["storage", "hdd", "rom"], suggest: COMMON_VALUES.storage.map(storageLabel), write: storageLabel, help: ["SSD / storage", "512GB", "Card, product page aur filter"] },
      { key: "screenSize", header: "Screen Size", width: 11, aliases: ["screen", "size"], suggest: COMMON_VALUES.screenSize, write: (inches) => Number(inches) || inches, help: ["Screen inch mein", "13.3", "Card, product page aur filter"] },
      { key: "display", header: "Display", width: 13, aliases: ["resolution", "panel"], suggest: COMMON_VALUES.display, help: ["Screen ki quality", "FHD", "Card aur product page"] },
      { key: "s_type", header: "Touch", width: 9, aliases: ["stype", "screentype", "touchscreen"], suggest: ["Yes", "No"], choices: FIXED_VALUES.s_type, write: (type) => (type === "Touch" ? "Yes" : "No"), help: ["Yes ya No. Khaali = No", "No", "Card, product page aur filter"] },
      { key: "graphics", header: "Graphics", width: 26, aliases: ["gpu", "graphicscard"], suggest: COMMON_VALUES.graphics, read: normalizeGraphics, help: ["Graphics ka naam", "Intel Iris Xe", "Product page aur filter"] },
      { key: "os", header: "Windows / OS", width: 18, aliases: ["os", "windows", "operatingsystem"], suggest: COMMON_VALUES.os, read: normalizeOs, help: ["Windows ya DOS", "Windows 11 Pro", "Product page aur filter"] },
      { key: "warranty", header: "Warranty", width: 13, suggest: COMMON_VALUES.warranty, read: tidyWarranty, help: ["Warranty kitni hai", "1 Year", "Card aur product page"] },
    ],
  },
  {
    title: "6. OPTIONAL",
    color: "64748B",
    tint: "F8FAFC",
    columns: [
      { key: "description", header: "Description", width: 44, aliases: ["shortdescription"], write: (text, product) => (text === autoDescription(product) ? "" : text), help: ["2-3 line. Khaali = apne aap ban jaata hai", "Refurbished business laptop, fully tested", "Product page"] },
      { key: "name", header: "Product Name", width: 48, aliases: ["name", "title"], write: (name, product) => (name === autoName(product) ? "" : name), help: ["Khaali chhodiye: Brand, Model, RAM waghairah se apne aap ban jaata hai", "(khaali)", "Product ka poora naam"] },
    ],
  },
];

// Read when present, and exported when a product has a value; not in the blank sheet, to keep it short
const EXTRA_SECTION = {
  title: "7. MORE DETAILS",
  color: "64748B",
  tint: "F8FAFC",
  columns: [
    { key: "purchasePrice", header: "Purchase Cost", width: 14, type: "money", aliases: ["purchaseprice", "cost", "costprice", "cp"] },
    { key: "detailedDescription", header: "Detailed Description", width: 50, aliases: ["longdescription", "details"] },
    { key: "keyboard", header: "Keyboard", width: 11, choices: FIXED_VALUES.keyboard },
    { key: "adapter", header: "Adapter", width: 12, aliases: ["charger"], choices: FIXED_VALUES.adapter },
    { key: "fingerprint", header: "Fingerprint", width: 12, choices: FIXED_VALUES.fingerprint },
    { key: "weight", header: "Weight (kg)", width: 12, type: "number" },
    { key: "dimensions", header: "Dimensions (cm)", width: 16, type: "number" },
    { key: "C_Type", header: "USB-C Ports", width: 12, type: "count", aliases: ["ctypeports", "ctype", "typec", "usbc"] },
    { key: "HDMI", header: "HDMI Ports", width: 11, type: "count" },
    { key: "USB", header: "USB Ports", width: 10, type: "count" },
  ],
};

// Hidden column of a downloaded sheet: the product is found again even when its name or specifications change
const ID_COLUMN = { key: "id", header: "Website ID", width: 28, hidden: true, aliases: ["productid"] };

export const SHEET_COLUMNS = [...SECTIONS, EXTRA_SECTION].flatMap((section) => section.columns);
export const SHEET_LOOKUP = headingLookup([...SHEET_COLUMNS, ID_COLUMN]);

/*──────────────────────────────────────────────
  Reading a row
──────────────────────────────────────────────*/

const YES = new Set(["yes", "y", "true", "1", "haan", "ha"]);
const NO = new Set(["no", "n", "false", "0", "nahi", "na"]);

/** "yes" -> "Touch", "non touch" -> "Non-Touch", "Backlight" -> undefined */
function matchChoice(value, { key, choices }) {
  const n = norm(value);
  const exact = choices.find((choice) => norm(choice) === n);
  if (exact) return exact;
  if (key === "fingerprint") return YES.has(n) ? "Yes" : NO.has(n) ? "No" : undefined;
  if (key === "s_type") {
    if (NO.has(n) || n.startsWith("non")) return "Non-Touch";
    if (YES.has(n) || n.includes("touch")) return "Touch";
  }
  return undefined;
}

/** One cell -> { value } or { error } */
function readCell(text, column) {
  if (isExcelError(text)) return { error: `${column.header}: the cell shows ${text}` };
  if (column.type) {
    const n = toNumber(text);
    if (Number.isNaN(n) || n < 0) return { error: `${column.header}: "${text}" is not a valid number` };
    if (column.type === "count" && !Number.isInteger(n)) return { error: `${column.header}: "${text}" must be a whole number` };
    return { value: column.type === "money" ? Math.round(n) : n };
  }
  if (column.choices) {
    const value = matchChoice(text, column);
    return value ? { value } : { error: `${column.header}: "${text}" is not allowed (use ${(column.suggest || column.choices).join(" or ")})` };
  }
  return { value: column.read ? column.read(text) : text };
}

/** The blank sheet's example row, left in by mistake */
export const isExampleRow = (raw) => /^example\b/i.test(raw.brand || "");

/**
 * One row of the product sheet -> product fields. Empty cells are left out, so an update never clears anything.
 * -> { name, named, key, category, data, errors }
 *   name     the Product Name cell, or the name made from brand, model and specifications
 *   named    true when the name was written in the sheet
 *   key      same configuration -> same key
 *   category the Category cell, or what the brand says ("Dell DT"); may be empty
 */
export function productFromSheetRow(raw) {
  const errors = [];
  const data = {};
  for (const column of SHEET_COLUMNS) {
    const text = column.multiple ? "" : raw[column.key];
    if (!text) continue;
    const { value, error } = readCell(text, column);
    if (error) errors.push(error);
    else data[column.key] = value;
  }

  // Suppliers write size, panel and touch together: `14"QHD+ Touch`
  if (data.screenSize) {
    const screen = parseDisplay(data.screenSize);
    if (screen.screenSize) data.screenSize = screen.screenSize;
    if (screen.display && !data.display) data.display = screen.display;
    if (screen.touch && !data.s_type) data.s_type = "Touch";
  }

  const { brand, line, category } = parseBrand(data.brand);
  const identity = { brand, line, model: clean(data.model) };
  if (data.brand) data.brand = brand;
  if (data.model) data.model = productModel(identity);

  const specs = { ...data, RAM: normalizeRam(data.RAM), storage: normalizeStorage(data.storage) };
  const named = Boolean(data.name);
  const name = named ? clean(data.name) : identity.model && productName({ ...specs, ...identity });
  if (!name) errors.push("Model is empty");

  const { category: categoryCell, ...fields } = data;
  return {
    name,
    named,
    key: productKey(brand, identity.model, specs),
    category: categoryCell || category,
    data: { ...fields, name },
    errors,
  };
}

/** What a new product still needs, as column headings: ["RAM", "Quantity"] */
export const missingForNew = (data) =>
  SHEET_COLUMNS.filter((column) => column.required && column.key !== "model" && data[column.key] === undefined).map(
    (column) => column.header
  );

/** The category of a new product when its cell is empty. */
export const categoryForNew = ({ data }) => defaultCategory(data.brand, `${data.model || ""} ${data.name}`);

/*──────────────────────────────────────────────
  Writing the workbook (blank sheet and "Download my products")
──────────────────────────────────────────────*/

const FONT = "Arial";
const HEADER_ROW = 2; // row 1 holds the section titles
const ROW_POINTS = 60; // tall enough to see a pasted photo
const FORMATTED_ROWS = 2000; // dropdowns and "missing" highlights reach this row
const LINE = { style: "thin", color: { argb: "FFE2E8F0" } };
const BORDER = { top: LINE, left: LINE, bottom: LINE, right: LINE };
// ₹1,08,300 (Indian digit grouping)
const RUPEES = '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"##,##0';

const solid = (rgb) => ({ type: "pattern", pattern: "solid", fgColor: { argb: `FF${rgb}` } });

const EXAMPLE = {
  brand: "Example: Dell",
  model: "Latitude 5320",
  color: "Carbon Black",
  category: "Laptops",
  originalPrice: 95000,
  onlinePrice: 70000,
  price: 52500,
  stock: 5,
  processor: "Intel Core i5-1145G7",
  RAM: "16",
  storage: "512",
  screenSize: "13.3",
  display: "FHD",
  s_type: "Non-Touch",
  graphics: "Intel Iris Xe",
  os: "Windows 11 Pro",
  warranty: "1 Year",
};

/** "Photo" -> "Photo 1" ... "Photo 4" (more when a product has more photos) */
const withPhotoColumns = (sections, count) =>
  sections.map((section) => ({
    ...section,
    columns: section.columns.flatMap((column) =>
      column.multiple
        ? Array.from({ length: count }, (_, i) => ({ ...column, header: `${column.header} ${i + 1}`, photoIndex: i }))
        : [column]
    ),
  }));

const hasValue = (value) => value !== undefined && value !== null && value !== "" && value !== 0;

const cellValue = (product, column) => {
  if (column.multiple) {
    const url = product.images?.[column.photoIndex];
    return url ? { text: url, hyperlink: url } : null;
  }
  const value = product[column.key];
  if (column.type === "count" && value === 0) return 0; // "0 in stock" is a value, an empty price is not
  if (!hasValue(value)) return null;
  return (column.write ? column.write(value, product) : value) || null;
};

function writeHeadings(ws, sections) {
  let start = 1;
  for (const { title, color, tint, columns } of sections) {
    const end = start + columns.length - 1;
    if (end > start) ws.mergeCells(1, start, 1, end);
    const band = ws.getCell(1, start);
    band.value = title;
    band.font = { name: FONT, size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    band.fill = solid(color);
    band.alignment = columns.length > 1 ? { vertical: "middle", horizontal: "left", indent: 1 } : { vertical: "middle", horizontal: "center" };

    columns.forEach((column, i) => {
      const cell = ws.getCell(HEADER_ROW, start + i);
      const font = { name: FONT, size: 10, bold: true, color: { argb: "FF0F172A" } };
      cell.value = column.required
        ? { richText: [{ text: column.header, font }, { text: " *", font: { ...font, color: { argb: "FFDC2626" } } }] }
        : column.header;
      cell.font = font;
      cell.fill = solid(tint);
      cell.border = BORDER;
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    });
    start = end + 1;
  }
  ws.getRow(1).height = 24;
  ws.getRow(HEADER_ROW).height = 30;
}

/** Look, number format and dropdown of a whole column, so new rows get them too. */
function formatColumn(ws, column, index) {
  const letter = columnLetter(index);
  const sheetColumn = ws.getColumn(index);
  sheetColumn.width = column.width;
  sheetColumn.hidden = Boolean(column.hidden);
  sheetColumn.style = {
    font: { name: FONT, size: 10 },
    border: BORDER,
    alignment: { vertical: "middle", horizontal: column.type ? "right" : "left", wrapText: !column.multiple },
    ...(column.type === "money" ? { numFmt: RUPEES } : {}),
  };

  const list = column.suggest || column.choices;
  if (list?.length) {
    ws.dataValidations.add(`${letter}${HEADER_ROW + 1}:${letter}${FORMATTED_ROWS}`, {
      type: "list",
      allowBlank: true,
      formulae: [`"${list.join(",")}"`],
      showErrorMessage: Boolean(column.choices), // suggestions accept other values too
      errorTitle: column.header,
      error: `Yahan sirf yeh likhiye: ${list.join(" / ")}`,
    });
  }
}

/** Required cells turn light red as soon as something else in their row is filled in. */
function highlightMissing(ws, columns) {
  const first = HEADER_ROW + 1;
  const last = columnLetter(columns.length);
  columns.forEach((column, i) => {
    if (!column.required) return;
    const letter = columnLetter(i + 1);
    ws.addConditionalFormatting({
      ref: `${letter}${first}:${letter}${FORMATTED_ROWS}`,
      rules: [
        {
          type: "expression",
          priority: i + 1,
          formulae: [`AND(COUNTA($A${first}:$${last}${first})>0,LEN(${letter}${first})=0)`],
          style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FFFECACA" } } },
        },
      ],
    });
  });
}

function addHelpSheet(wb) {
  const ws = wb.addWorksheet("Kaise bharein", {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = [{ width: 18 }, { width: 11 }, { width: 62 }, { width: 30 }, { width: 46 }];
  const text = (cell, value, font = {}) => {
    cell.value = value;
    cell.font = { name: FONT, size: 11, ...font };
    cell.alignment = { vertical: "middle", wrapText: true };
  };

  ws.mergeCells("A1:E1");
  text(ws.getCell("A1"), "Yeh Excel kaise bharein", { size: 16, bold: true });
  ws.getRow(1).height = 30;
  const steps = [
    '"Products" sheet mein ek product = ek row. Row 3 sirf example hai, usko hata dijiye (import mein nahi jaati).',
    "Laal * wale column zaroori hain. Koi zaroori cell khaali reh jaaye to woh laal ho jaata hai.",
    "Photo: photo copy kijiye, product ki row mein Photo 1 par click kijiye, Ctrl+V dabaiye. Phir kona pakad kar chhoti kar lijiye; website par poori quality hi jaayegi.",
    "Quantity mein abhi ke total piece likhiye. Wahi file dobara upload karne se stock double nahi hota.",
    "Jo cell khaali chhodenge, website par us product ka woh hissa jaisa hai waisa hi rahega.",
    "Save karke website par Admin > Import from Excel mein file daaliye, result dekhiye, phir Import dabaiye.",
  ];
  steps.forEach((step, i) => {
    const row = i + 3;
    ws.mergeCells(row, 1, row, 5);
    text(ws.getCell(row, 1), `${i + 1}.  ${step}`);
    ws.getRow(row).height = 22;
  });

  let r = steps.length + 4;
  ["Column", "Zaroori?", "Kya likhna hai", "Example", "Website par kahan dikhta hai"].forEach((title, i) => {
    const cell = ws.getCell(r, i + 1);
    text(cell, title, { bold: true, color: { argb: "FFFFFFFF" } });
    cell.fill = solid("0F172A");
    cell.border = BORDER;
  });
  ws.getRow(r).height = 24;
  for (const { tint, columns } of SECTIONS) {
    for (const { header, required, multiple, help } of columns) {
      r += 1;
      const values = [multiple ? `${header} 1 – ${PHOTO_COLUMNS}` : header, required ? "Haan *" : "", ...help];
      values.forEach((value, i) => {
        const cell = ws.getCell(r, i + 1);
        text(cell, value, { size: 10, bold: i === 0, ...(i === 1 ? { color: { argb: "FFDC2626" } } : {}) });
        cell.border = BORDER;
        if (i === 0) cell.fill = solid(tint);
      });
      ws.getRow(r).height = Math.max(...help.map((value, i) => Math.ceil(value.length / [58, 28, 43][i]))) * 14 + 8;
    }
  }
}

/**
 * When Excel saves a workbook it shrinks every photo to the size it has on the sheet, so a photo made small to
 * fit its cell would be blurry on the website. This setting turns that off; exceljs has no option for it.
 */
async function keepPhotoQuality(file) {
  const zip = await JSZip.loadAsync(file);
  const workbook = await zip.file("xl/workbook.xml").async("string");
  zip.file("xl/workbook.xml", workbook.replace("<workbookPr ", '<workbookPr autoCompressPictures="0" '));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

/** The "Products" Excel file: filled with `products`, or blank with one example row. */
export async function buildProductSheet(products = []) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Maheshwari Computer Services";

  const photoColumns = Math.max(PHOTO_COLUMNS, ...products.map((p) => p.images?.length || 0));
  const extras = EXTRA_SECTION.columns.filter((column) => products.some((p) => hasValue(p[column.key])));
  const sections = withPhotoColumns(extras.length ? [...SECTIONS, { ...EXTRA_SECTION, columns: extras }] : SECTIONS, photoColumns);
  if (products.some((product) => product.id)) sections.push({ title: "", color: "64748B", tint: "F8FAFC", columns: [ID_COLUMN] });
  const columns = sections.flatMap((section) => section.columns);

  const ws = wb.addWorksheet("Products", {
    properties: { defaultRowHeight: ROW_POINTS },
    views: [{ state: "frozen", xSplit: 2, ySplit: HEADER_ROW }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `1:${HEADER_ROW}` },
  });
  columns.forEach((column, i) => formatColumn(ws, column, i + 1));
  writeHeadings(ws, sections);
  highlightMissing(ws, columns);

  const rows = products.length ? products : [EXAMPLE];
  rows.forEach((product, i) => {
    const row = ws.getRow(HEADER_ROW + 1 + i);
    row.height = ROW_POINTS;
    columns.forEach((column, c) => {
      const cell = row.getCell(c + 1);
      cell.value = cellValue(product, column);
      if (cell.value?.hyperlink) {
        cell.font = { name: FONT, size: 8, underline: true, color: { argb: "FF2563EB" } };
        cell.alignment = { vertical: "middle", horizontal: "fill" }; // long links stay inside their cell
      } else if (!products.length) {
        cell.font = { name: FONT, size: 10, italic: true, color: { argb: "FF64748B" } };
      }
    });
  });

  if (!products.length) {
    const imageId = wb.addImage({ filename: EXAMPLE_PHOTO, extension: "png" });
    const col = columns.findIndex((column) => column.multiple);
    ws.addImage(imageId, { tl: { col: col + 0.12, row: HEADER_ROW + 0.08 }, ext: { width: 92, height: 69 }, editAs: "oneCell" });
  }

  addHelpSheet(wb);
  return keepPhotoQuality(await wb.xlsx.writeBuffer());
}
