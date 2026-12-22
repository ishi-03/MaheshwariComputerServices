import ExcelJS from "exceljs";
import asyncHandler from "../middlewares/asyncHandler.js";
import Product from "../models/productModel.js";
import Category from "../models/categoryModel.js";
import { RestockHistory } from "../models/restockHistoryModel.js";
import { mapWithConcurrency } from "../utils/concurrency.js";
import { httpError } from "../utils/httpError.js";
import { productFromLotRow } from "../utils/lotSheet.js";

const NAME_COLLATION = { locale: "en", strength: 2 }; // case-insensitive, matches the name index
const SAVE_CONCURRENCY = 8;
const MAX_ROWS = 2000;
const HEADER_SCAN_ROWS = 15; // headings may sit below a title, as in supplier lot sheets

/*──────────────────────────────────────────────
  Two file formats are recognised by their headings:

  1. Detailed template (one product per row): Name, Category, Brand, Price…
     Same columns for import, template and export, so they always agree.
  2. Supplier lot sheet (one unit per row): Service Tag, New Lot, Make, Model,
     Full Specification, Online Price (INR), Price. Units with the same
     configuration become one product; stock = number of units.
──────────────────────────────────────────────*/
const COLUMNS = [
  { key: "name", header: "Name", required: true, width: 40, aliases: ["productname", "title"] },
  { key: "category", header: "Category", required: true, width: 18 },
  { key: "brand", header: "Brand", required: true, width: 12 },
  { key: "model", header: "Model", width: 22, aliases: ["modelname", "modelno"] },
  { key: "price", header: "Price", required: true, width: 12, type: "number", aliases: ["sellingprice", "saleprice", "sp"] },
  { key: "originalPrice", header: "Original Price (MRP)", required: true, width: 20, type: "number", aliases: ["mrp", "originalprice", "listprice"] },
  { key: "purchasePrice", header: "Purchase Price", width: 15, type: "number", aliases: ["cost", "costprice", "cp"] },
  { key: "stock", header: "Stock", required: true, width: 10, type: "number", aliases: ["qty", "quantity", "stockqty"] },
  { key: "description", header: "Description", required: true, width: 40, aliases: ["shortdescription"] },
  { key: "detailedDescription", header: "Detailed Description", width: 50, aliases: ["longdescription", "details"] },
  { key: "processor", header: "Processor", required: true, width: 26, aliases: ["cpu"] },
  { key: "RAM", header: "RAM (GB)", required: true, width: 10, aliases: ["memory"] },
  { key: "storage", header: "Storage (GB)", required: true, width: 13, aliases: ["ssd", "hdd", "rom"] },
  { key: "screenSize", header: "Screen Size (inch)", width: 17, aliases: ["screen"] },
  { key: "display", header: "Display", width: 16, aliases: ["resolution", "panel"] },
  { key: "s_type", header: "Screen Type", width: 13, enumPath: "s_type", aliases: ["stype", "touch", "touchscreen"] },
  { key: "os", header: "Operating System", width: 18, aliases: ["operatingsystem"] },
  { key: "graphics", header: "Graphics", width: 26, aliases: ["gpu", "graphicscard"] },
  { key: "color", header: "Color", width: 14, aliases: ["colour"] },
  { key: "keyboard", header: "Keyboard", width: 11, enumPath: "keyboard" },
  { key: "adapter", header: "Adapter", width: 12, enumPath: "adapter", aliases: ["charger"] },
  { key: "fingerprint", header: "Fingerprint", width: 12, enumPath: "fingerprint" },
  { key: "warranty", header: "Warranty", width: 14 },
  { key: "weight", header: "Weight (kg)", width: 12, type: "number" },
  { key: "dimensions", header: "Dimensions", width: 12, type: "number" },
  { key: "C_Type", header: "C-Type Ports", width: 12, type: "number", aliases: ["ctype", "typec", "usbc"] },
  { key: "HDMI", header: "HDMI Ports", width: 11, type: "number", aliases: ["hdmi"] },
  { key: "USB", header: "USB Ports", width: 10, type: "number", aliases: ["usb"] },
  { key: "images", header: "Image URLs", width: 50, aliases: ["images", "image", "imageurl", "photos"] },
];

const LOT_COLUMNS = [
  { key: "serviceTag", header: "Service Tag", width: 14, aliases: ["servicetagno", "serialnumber"] },
  { key: "lot", header: "New Lot", width: 10, aliases: ["lot", "lotno", "lotnumber", "batch", "batchno"] },
  { key: "make", header: "Make", width: 14, aliases: ["brand", "company", "manufacturer"] },
  { key: "model", header: "Model", width: 26, aliases: ["modelname", "modelno"] },
  { key: "specification", header: "Full Specification", width: 90, aliases: ["specification", "specifications", "specs", "spec", "configuration", "config"] },
  { key: "onlinePrice", header: "Online Price (INR)", width: 18, aliases: ["onlineprice", "mrp", "marketprice", "listprice", "retailprice", "originalprice"] },
  { key: "price", header: "Price", width: 12, aliases: ["sellingprice", "offerprice", "ourprice", "rate"] },
  { key: "category", header: "Category", width: 14, aliases: [] },
  { key: "images", header: "Image URLs", width: 40, aliases: ["images", "image", "imageurl", "photos"] },
];

const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]/g, "");

// header text -> column def
const lookupFor = (columns) => {
  const lookup = new Map();
  for (const col of columns) {
    lookup.set(norm(col.header), col);
    lookup.set(norm(col.key), col);
    (col.aliases || []).forEach((a) => lookup.set(norm(a), col));
  }
  return lookup;
};
const DETAILED_LOOKUP = lookupFor(COLUMNS);
const LOT_LOOKUP = lookupFor(LOT_COLUMNS);

const enumValues = (path) => Product.schema.path(path)?.enumValues || [];

// exceljs cell values can be rich text, hyperlinks, formulas, dates...
const cellText = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value.richText)) return value.richText.map((r) => r.text).join("");
    if ("result" in value) return cellText(value.result);
    if ("text" in value) return cellText(value.text);
    if ("hyperlink" in value) return String(value.hyperlink);
    return "";
  }
  return String(value).trim();
};

const toNumber = (raw) => {
  const cleaned = String(raw).replace(/[₹$,\s]|rs\.?|inr|\/-/gi, "");
  const n = Number(cleaned);
  return cleaned !== "" && Number.isFinite(n) ? n : NaN;
};

const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

const errorMessages = (err) =>
  err?.errors ? Object.values(err.errors).map((e) => e.message) : [err?.message || "Could not save"];

const matchEnum = (raw, col) => {
  const options = enumValues(col.enumPath);
  const n = norm(raw);
  let hit = options.find((o) => norm(o) === n);
  if (!hit && col.enumPath === "fingerprint") {
    if (["y", "true", "1", "haan", "ha"].includes(n)) hit = "Yes";
    if (["n", "false", "0", "nahi", "na"].includes(n)) hit = "No";
  }
  if (!hit && col.enumPath === "s_type") {
    if (n.startsWith("non") || n === "no") hit = "Non-Touch";
    else if (n.includes("touch") || n === "yes") hit = "Touch";
  }
  return hit;
};

/** Image links separated by commas, new lines, | or ; -> { urls } or { error } */
const parseImageUrls = (value) => {
  const urls = String(value)
    .split(/[\n,|;]+/)
    .map((u) => u.trim())
    .filter(Boolean);
  const bad = urls.find((u) => !/^https?:\/\//i.test(u));
  return bad ? { error: `Image URLs must start with http(s):// (${bad})` } : { urls };
};

async function readWorkbook(file) {
  const workbook = new ExcelJS.Workbook();
  const name = (file.originalname || "").toLowerCase();
  if (name.endsWith(".csv")) {
    const { Readable } = await import("stream");
    await workbook.csv.read(Readable.from(file.buffer));
  } else {
    await workbook.xlsx.load(file.buffer);
  }
  return workbook;
}

/** Which column number each known heading is in; unknown headings are listed. */
function mapColumns(cells, lookup) {
  const columns = {};
  const unknownHeaders = [];
  for (const { text, col } of cells) {
    const def = lookup.get(norm(text));
    if (def && !columns[def.key]) columns[def.key] = col;
    else unknownHeaders.push(text);
  }
  return { columns, unknownHeaders };
}

/**
 * Finds the heading row in the first rows of every sheet (supplier sheets start with a title)
 * and tells which format the file is in. A lot sheet wins over the detailed template.
 */
function findHeader(workbook) {
  let detailed = null;
  for (const sheet of workbook.worksheets) {
    const last = Math.min(sheet.rowCount, HEADER_SCAN_ROWS);
    for (let r = 1; r <= last; r++) {
      const cells = [];
      sheet.getRow(r).eachCell((cell, col) => {
        const text = cellText(cell.value);
        if (text) cells.push({ text, col });
      });
      if (cells.length < 3) continue;

      const lot = mapColumns(cells, LOT_LOOKUP);
      if (lot.columns.specification && (lot.columns.model || lot.columns.make)) {
        return { format: "lot", sheet, headerRow: r, ...lot };
      }
      if (!detailed) {
        const found = mapColumns(cells, DETAILED_LOOKUP);
        if (found.columns.name && Object.keys(found.columns).length >= 3) {
          detailed = { format: "detailed", sheet, headerRow: r, ...found };
        }
      }
    }
  }
  return detailed;
}

/** Non-empty rows under the heading row, as { rowNumber, raw: { key: text } } */
function readRows(sheet, headerRow, columns) {
  const rows = [];
  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const raw = {};
    let hasData = false;
    for (const [key, c] of Object.entries(columns)) {
      const text = cellText(row.getCell(c).value);
      if (text !== "") hasData = true;
      raw[key] = text;
    }
    if (hasData) rows.push({ rowNumber: r, raw });
  }
  return rows;
}

/**
 * Category names -> ids. Matching ignores case and a plural "s" ("Laptop" = "Laptops").
 * Missing categories are created on a real import; a dry run only lists them.
 */
function categoryResolver(categories, dryRun) {
  const key = (name) => String(name).trim().toLowerCase().replace(/s$/, "");
  const byKey = new Map(categories.map((c) => [key(c.name), c]));
  const created = [];
  return {
    created,
    /** -> { id } | { pending: true } | { error } */
    async resolve(rawName) {
      const name = String(rawName || "").trim();
      const hit = byKey.get(key(name));
      if (hit) return hit.pending ? { pending: true } : { id: hit._id };
      if (name.length > 32) return { error: `Category "${name}" is longer than 32 characters` };
      created.push(name);
      if (dryRun) {
        byKey.set(key(name), { pending: true, name });
        return { pending: true };
      }
      const category = await Category.create({ name });
      byKey.set(key(name), category);
      return { id: category._id };
    },
  };
}

/** Validate (dry run) or save the documents, a few at a time; failures become row errors. */
async function validateOrSave(writes, results, dryRun) {
  await mapWithConcurrency(writes, SAVE_CONCURRENCY, async (write) => {
    try {
      if (dryRun) await write.doc.validate(write.pendingCategory ? { pathsToSkip: ["category"] } : undefined);
      else await write.doc.save();
    } catch (err) {
      write.failed = true;
      results[write.slot] = { ...results[write.slot], status: "error", errors: errorMessages(err) };
    }
  });
}

const countBy = (results, status) => results.filter((r) => r.status === status).length;

/*──────────────────────────────────────────────
  Detailed template: one product per row, matched by Name
──────────────────────────────────────────────*/
async function importDetailedSheet({ sheet, headerRow, columns }, { dryRun }) {
  const rows = readRows(sheet, headerRow, columns);
  if (rows.length === 0) throw httpError(400, "No product rows found under the header row");
  if (rows.length > MAX_ROWS) throw httpError(400, `Too many rows (${rows.length}). Max ${MAX_ROWS} per import.`);

  const categories = categoryResolver(await Category.find({}).lean(), dryRun);

  // Load every product the file refers to in ONE query (case-insensitive via the
  // collated name index) instead of one findOne() per row.
  const fileNames = [...new Set(rows.map((r) => String(r.raw.name || "").trim()).filter(Boolean))];
  const existingProducts = fileNames.length
    ? await Product.find({ name: { $in: fileNames } }).collation(NAME_COLLATION)
    : [];
  const existingByName = new Map(existingProducts.map((p) => [p.name.trim().toLowerCase(), p]));

  const results = [];
  const writes = []; // validated rows waiting to be saved
  const seenNames = new Set();

  for (const { rowNumber, raw } of rows) {
    const errors = [];
    const data = {};

    for (const col of COLUMNS) {
      if (!(col.key in raw)) continue;
      const value = raw[col.key];
      if (value === "") continue;

      if (col.type === "number") {
        const n = toNumber(value);
        if (Number.isNaN(n) || n < 0) errors.push(`${col.header}: "${value}" is not a valid number`);
        else data[col.key] = n;
      } else if (col.enumPath) {
        const hit = matchEnum(value, col);
        if (!hit) errors.push(`${col.header}: "${value}" not allowed (use ${enumValues(col.enumPath).join(", ")})`);
        else data[col.key] = hit;
      } else if (col.key === "images") {
        const images = parseImageUrls(value);
        if (images.error) errors.push(images.error);
        else data.images = images.urls;
      } else {
        data[col.key] = value;
      }
    }

    const name = data.name?.trim();
    if (!name) {
      results.push({ row: rowNumber, name: "", status: "error", errors: ["Name is empty"] });
      continue;
    }
    if (seenNames.has(name.toLowerCase())) {
      results.push({ row: rowNumber, name, status: "error", errors: ["Duplicate name in this file"] });
      continue;
    }
    seenNames.add(name.toLowerCase());

    let pendingCategory = false;
    if (data.category) {
      const category = await categories.resolve(data.category);
      delete data.category;
      if (category.error) errors.push(category.error);
      else if (category.pending) pendingCategory = true;
      else data.category = category.id;
    }

    const existing = existingByName.get(name.toLowerCase());

    if (!existing) {
      if (!data.detailedDescription && data.description) data.detailedDescription = data.description;
      for (const col of COLUMNS) {
        if (!col.required) continue;
        if (col.key === "category" && pendingCategory) continue;
        if (data[col.key] === undefined || data[col.key] === "") {
          if (!errors.some((e) => e.startsWith(col.header))) errors.push(`${col.header} is required`);
        }
      }
    }

    if (errors.length) {
      results.push({ row: rowNumber, name, status: "error", errors });
      continue;
    }

    const doc = existing || new Product();
    doc.set(data);
    const slot = results.push({ row: rowNumber, name, status: existing ? "updated" : "created" }) - 1;
    writes.push({ slot, doc, pendingCategory });
  }

  await validateOrSave(writes, results, dryRun);

  return {
    format: "detailed",
    totalRows: rows.length,
    created: countBy(results, "created"),
    updated: countBy(results, "updated"),
    failed: countBy(results, "error"),
    createdCategories: [...new Set(categories.created)],
    results,
  };
}

/*──────────────────────────────────────────────
  Supplier lot sheet: one unit per row
──────────────────────────────────────────────*/

// Spec fields filled in on an existing product only when it has no value yet,
// so corrections made in the admin panel are kept
const FILL_IF_EMPTY = ["model", "processor", "RAM", "storage", "screenSize", "display", "os", "graphics", "color", "warranty"];

/** Two configurations that only differ in display or OS would get the same name: add the difference. */
function makeNamesUnique(groups) {
  const byName = new Map();
  for (const group of groups) {
    const key = group.name.toLowerCase();
    byName.set(key, [...(byName.get(key) || []), group]);
  }
  for (const list of byName.values()) {
    if (list.length < 2) continue;
    const used = new Set();
    list.forEach((group, i) => {
      const { screenSize, display, os } = group.data;
      let name = `${group.name} (${[screenSize && `${screenSize}"`, display, os].filter(Boolean).join(" ")})`;
      if (used.has(name.toLowerCase())) name = `${group.name} #${i + 1}`;
      used.add(name.toLowerCase());
      group.name = name;
      group.data.name = name;
    });
  }
}

const restockNote = (fileName, lots) =>
  [`Excel import${fileName ? `: ${fileName}` : ""}`, lots.length && `Lot ${lots.join(", ")}`]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 200);

async function importLotSheet({ sheet, headerRow, columns }, { dryRun, fileName }) {
  // Rows with only numbers (e.g. totals) are not units
  const units = readRows(sheet, headerRow, columns).filter(
    ({ raw }) => raw.model || raw.specification || raw.serviceTag
  );
  if (units.length === 0) throw httpError(400, "No units found under the header row");
  if (units.length > MAX_ROWS) throw httpError(400, `Too many rows (${units.length}). Max ${MAX_ROWS} per import.`);

  const results = [];
  const groups = new Map(); // configuration key -> units
  const rowOfTag = new Map();

  for (const { rowNumber, raw } of units) {
    const tag = (raw.serviceTag || "").toUpperCase().replace(/\s+/g, "");
    const errors = [];
    if (tag && rowOfTag.has(tag)) errors.push(`Service tag ${tag} is also in row ${rowOfTag.get(tag)}`);

    const price = toNumber(raw.price || raw.onlinePrice);
    const onlinePrice = raw.onlinePrice ? toNumber(raw.onlinePrice) : NaN;
    if (!raw.price && !raw.onlinePrice) errors.push("Price is empty");
    else if (!(price > 0)) errors.push(`Price "${raw.price || raw.onlinePrice}" is not a valid amount`);

    const images = raw.images ? parseImageUrls(raw.images) : { urls: [] };
    if (images.error) errors.push(images.error);

    const product = productFromLotRow(raw);
    if (product.errors) errors.push(...product.errors);

    if (errors.length) {
      results.push({ row: rowNumber, name: [tag, raw.model].filter(Boolean).join(" · "), status: "error", errors });
      continue;
    }

    if (tag) rowOfTag.set(tag, rowNumber);
    let group = groups.get(product.key);
    if (!group) {
      group = { ...product, rows: [], tags: [], untagged: 0, prices: [], onlinePrices: [], lots: new Set(), lotOfTag: new Map(), untaggedLots: new Set(), images: [] };
      groups.set(product.key, group);
    }
    group.rows.push(rowNumber);
    if (tag) group.tags.push(tag);
    else group.untagged += 1;
    group.prices.push(Math.round(price));
    if (onlinePrice > 0) group.onlinePrices.push(Math.round(onlinePrice));
    if (raw.lot) {
      group.lots.add(raw.lot);
      if (tag) group.lotOfTag.set(tag, raw.lot);
      else group.untaggedLots.add(raw.lot);
    }
    if (!group.images.length) group.images = images.urls;
  }

  makeNamesUnique([...groups.values()]);

  // Products from earlier lot sheets with the same configuration, and products that already hold these units
  const keys = [...groups.keys()];
  const tags = [...rowOfTag.keys()];
  const [existing, tagHolders, categoryDocs] = await Promise.all([
    keys.length ? Product.find({ importKey: { $in: keys } }).select("+importKey +serviceTags") : [],
    tags.length ? Product.find({ serviceTags: { $in: tags } }).select("name +serviceTags").lean() : [],
    Category.find({}).lean(),
  ]);
  const productByKey = new Map(existing.map((p) => [p.importKey, p]));
  const holderOfTag = new Map();
  for (const p of tagHolders) for (const t of p.serviceTags || []) holderOfTag.set(t, p);
  const categories = categoryResolver(categoryDocs, dryRun);

  const writes = [];
  for (const group of groups.values()) {
    const product = productByKey.get(group.key);
    const notes = [];

    // Units already in stock (an earlier import of this sheet) are not added again
    const newTags = [];
    const elsewhere = [];
    for (const tag of group.tags) {
      const holder = holderOfTag.get(tag);
      if (!holder) newTags.push(tag);
      else if (!product || !holder._id.equals(product._id)) elsewhere.push(`${tag} (${holder.name})`);
    }
    if (elsewhere.length) notes.push(`Already in another product, not added: ${elsewhere.join(", ")}`);
    const added = newTags.length + group.untagged;
    const addedLots = [...new Set([...newTags.map((t) => group.lotOfTag.get(t)).filter(Boolean), ...group.untaggedLots])];

    const price = Math.max(...group.prices);
    const mrp = group.onlinePrices.length ? Math.max(...group.onlinePrices) : price;
    if (new Set(group.prices).size > 1) {
      notes.push(`Units have different prices (${rupees(Math.min(...group.prices))} – ${rupees(price)}); using ${rupees(price)}`);
    }

    const result = {
      row: group.rows[0],
      rows: group.rows,
      name: product?.name || group.name,
      units: group.rows.length,
      added,
      price,
      notes,
    };

    let doc = product;
    let pendingCategory = false;
    if (product) {
      if (product.price !== price) result.previousPrice = product.price;
      for (const key of FILL_IF_EMPTY) if (!product[key] && group.data[key]) product[key] = group.data[key];
      product.price = price;
      product.originalPrice = mrp;
      if (added) product.$inc("stock", added); // atomic: orders may change stock meanwhile
      if (newTags.length) product.serviceTags = [...(product.serviceTags || []), ...newTags];
      if (!product.images?.length && group.images.length) product.images = group.images;
      result.status = added || result.previousPrice !== undefined || product.isModified() ? "updated" : "unchanged";
    } else {
      if (added === 0) {
        results.push({ ...result, status: "error", errors: ["All units of this product are already in other products"] });
        continue;
      }
      const category = await categories.resolve(group.category);
      if (category.error) {
        results.push({ ...result, status: "error", errors: [category.error] });
        continue;
      }
      pendingCategory = Boolean(category.pending);
      doc = new Product({
        ...group.data,
        category: category.id,
        price,
        originalPrice: mrp,
        stock: added,
        images: group.images,
        serviceTags: newTags.length ? newTags : undefined,
        importKey: group.key,
      });
      result.status = "created";
    }

    const slot = results.push(result) - 1;
    if (result.status !== "unchanged") writes.push({ slot, doc, pendingCategory, added, lots: addedLots });
  }

  await validateOrSave(writes, results, dryRun);

  // Log the units received, like a manual restock
  if (!dryRun) {
    const logs = writes
      .filter((w) => !w.failed && w.added > 0)
      .map((w) => ({ product: w.doc._id, quantity: w.added, note: restockNote(fileName, w.lots) }));
    if (logs.length) await RestockHistory.insertMany(logs);
  }

  results.sort((a, b) => a.row - b.row);
  const ok = writes.filter((w) => !w.failed);
  return {
    format: "lot",
    totalRows: units.length,
    products: groups.size,
    created: countBy(results, "created"),
    updated: countBy(results, "updated"),
    unchanged: countBy(results, "unchanged"),
    failed: countBy(results, "error"),
    unitsAdded: ok.reduce((sum, w) => sum + w.added, 0),
    hasServiceTags: Boolean(columns.serviceTag),
    lots: [...new Set([...groups.values()].flatMap((g) => [...g.lots]))],
    createdCategories: [...new Set(categories.created)],
    results,
  };
}

/*──────────────────────────────────────────────
  POST /api/products/import   (multipart: file)
  body.dryRun = "true" -> validate only
──────────────────────────────────────────────*/
export const importProducts = asyncHandler(async (req, res) => {
  if (!req.file) throw httpError(400, "Please upload an Excel (.xlsx) or CSV file");
  const dryRun = String(req.body?.dryRun) === "true";

  let workbook;
  try {
    workbook = await readWorkbook(req.file);
  } catch {
    throw httpError(400, "Could not read the file. Save it as .xlsx or .csv and try again.");
  }
  if (!workbook.worksheets.length) throw httpError(400, "The file has no sheets");

  const header = findHeader(workbook);
  if (!header) {
    throw httpError(
      400,
      'Could not find the column headings. Use the template, or a lot sheet with "Make", "Model" and "Full Specification" columns.'
    );
  }

  const summary =
    header.format === "lot"
      ? await importLotSheet(header, { dryRun, fileName: req.file.originalname })
      : await importDetailedSheet(header, { dryRun });

  res.json({ dryRun, sheetName: header.sheet.name, unknownHeaders: header.unknownHeaders, ...summary });
});

/*──────────────────────────────────────────────
  Workbook builders used by templates + export
──────────────────────────────────────────────*/
const styleHeader = (ws, isRequired) => {
  const header = ws.getRow(1);
  header.height = 22;
  header.eachCell((cell, i) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isRequired(i - 1) ? "FFB91C1C" : "FF475569" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
};

function buildWorkbook(rows) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Maheshwari Computer Services";
  const ws = wb.addWorksheet("Products", { views: [{ state: "frozen", ySplit: 1 }] });

  ws.columns = COLUMNS.map((c) => ({ header: c.header + (c.required ? " *" : ""), key: c.key, width: c.width }));
  styleHeader(ws, (i) => COLUMNS[i].required);
  rows.forEach((r) => ws.addRow(r));

  // Dropdowns for fixed-choice columns
  const lastRow = Math.max(500, rows.length + 200);
  COLUMNS.forEach((col, i) => {
    if (!col.enumPath) return;
    const list = enumValues(col.enumPath);
    const letter = ws.getColumn(i + 1).letter;
    for (let r = 2; r <= lastRow; r++) {
      ws.getCell(`${letter}${r}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [`"${list.join(",")}"`],
        showErrorMessage: true,
        errorTitle: "Invalid value",
        error: `Choose one of: ${list.join(", ")}`,
      };
    }
  });

  // Help sheet
  const help = wb.addWorksheet("Instructions");
  help.columns = [
    { header: "Column", key: "col", width: 24 },
    { header: "Required", key: "req", width: 10 },
    { header: "Allowed values / notes", key: "notes", width: 80 },
  ];
  help.getRow(1).font = { bold: true };
  const notes = {
    name: "Unique product name. If a product with the same name already exists it will be UPDATED.",
    category: "Category name. A new category is created automatically if it doesn't exist.",
    brand: "e.g. Dell, HP, Lenovo, Apple",
    model: "Optional, e.g. Latitude 7490",
    price: "Selling price in ₹",
    originalPrice: "MRP in ₹ (shown struck-through)",
    purchasePrice: "Your cost price (admin only)",
    stock: "Units available",
    detailedDescription: "Optional. Defaults to Description.",
    processor: "e.g. Intel Core i5-8350U",
    RAM: "GB, e.g. 16 (16GB also works)",
    storage: "GB, e.g. 512 (1TB also works)",
    screenSize: 'Inches, e.g. 14 or 15.6. Leave empty for desktops without a screen.',
    display: "Optional, e.g. FHD, QHD+ OLED",
    os: "Optional, e.g. Windows 11 Home",
    graphics: "Optional, e.g. Intel Iris Xe, NVIDIA GeForce RTX 3050 6GB",
    color: "Optional, e.g. Silver",
    warranty: "Optional, e.g. 6 Months",
    images: "Optional. One or more image links separated by comma. You can also add images later from Edit Product.",
  };
  COLUMNS.forEach((c) =>
    help.addRow({
      col: c.header,
      req: c.required ? "Yes" : "",
      notes: c.enumPath ? enumValues(c.enumPath).join(", ") : notes[c.key] || "",
    })
  );

  return wb;
}

function buildLotTemplate() {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Maheshwari Computer Services";
  const ws = wb.addWorksheet("Lot Inventory", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = LOT_COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  const required = new Set(["make", "model", "specification", "price"]);
  styleHeader(ws, (i) => required.has(LOT_COLUMNS[i].key));
  ws.addRow({
    serviceTag: "EXAMPLE1",
    lot: "GH153",
    make: "Dell LT",
    model: "DC15250",
    specification:
      'i5 - 13th Gen 1334U | 16GB (1x16GB) | 512GB SSD | 15.6"FHD | Win 11 SL | Intel Graphics | 3 Yrs Wty | Platinum Silver',
    onlinePrice: 84990,
    price: 63743,
  });
  ws.addRow({
    serviceTag: "EXAMPLE2",
    lot: "GH153",
    make: "Inspiron LT",
    model: "Inspiron 14 Plus 7441",
    specification:
      'X Plus - SD Gen 64-100 | 16GB | 512GB SSD | 14"QHD+ Touch | Win 11 SL | Qualcomm Adreno GPU | 3 Yrs Wty | Ice Blue',
    onlinePrice: 122000,
    price: 91500,
  });

  const help = wb.addWorksheet("Instructions");
  help.columns = [
    { header: "Column", key: "col", width: 22 },
    { header: "What to enter", key: "notes", width: 110 },
  ];
  help.getRow(1).font = { bold: true };
  [
    ["Service Tag", "One row per unit. Units already imported (same service tag) are not added to stock again."],
    ["New Lot", "Optional. Saved in the restocking history."],
    ["Make", 'Brand or product line + LT (laptop) or DT (desktop), e.g. "Dell LT", "Inspiron LT", "Dell Plus DT".'],
    ["Model", "e.g. DC15250, Inspiron 14 Plus 7441, Latitude 5320"],
    ["Full Specification", "Parts separated by |  in this order: Processor | RAM | SSD | Display | OS | Graphics | Warranty | Colour"],
    ["Online Price (INR)", "Market price, shown struck-through as the MRP."],
    ["Price", "Your selling price."],
    ["Category", "Optional. Empty = Laptops (LT) or Desktops (DT)."],
    ["Image URLs", "Optional. Photo links separated by comma."],
    [],
    ["How it works", "Units with the same make, model and specification become one product. Its stock = number of units."],
  ].forEach(([col, notes]) => help.addRow({ col, notes }));
  return wb;
}

const sendWorkbook = async (res, wb, fileName) => {
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  await wb.xlsx.write(res);
  res.end();
};

/*──────────────────────────────────────────────
  GET /api/products/import/template?format=lot|detailed
──────────────────────────────────────────────*/
export const downloadImportTemplate = asyncHandler(async (req, res) => {
  if (req.query.format === "lot") return sendWorkbook(res, buildLotTemplate(), "lot-sheet-template.xlsx");

  const example = {
    name: "Dell Latitude 7490 i5 8th Gen",
    category: "Laptops",
    brand: "Dell",
    model: "Latitude 7490",
    price: 21999,
    originalPrice: 45000,
    purchasePrice: 17500,
    stock: 10,
    description: "Refurbished business laptop in excellent condition",
    detailedDescription: "Grade A refurbished, fully tested, original battery.",
    processor: "Intel Core i5-8350U",
    RAM: "16",
    storage: "512",
    screenSize: "14",
    display: "FHD",
    s_type: "Non-Touch",
    os: "Windows 11 Pro",
    graphics: "Intel UHD Graphics 620",
    color: "Black",
    keyboard: "Backlit",
    adapter: "Original",
    fingerprint: "No",
    warranty: "6 Months",
    weight: 1.4,
    dimensions: 14,
    C_Type: 1,
    HDMI: 1,
    USB: 3,
    images: "",
  };
  await sendWorkbook(res, buildWorkbook([example]), "product-import-template.xlsx");
});

/*──────────────────────────────────────────────
  GET /api/products/export  — all products, same format
──────────────────────────────────────────────*/
export const exportProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({}).populate("category", "name").sort({ createdAt: -1 }).lean();
  const rows = products.map((p) => {
    const o = {};
    for (const c of COLUMNS) {
      if (c.key === "category") o.category = p.category?.name || "";
      else if (c.key === "images") o.images = (p.images || []).join(", ");
      else o[c.key] = p[c.key];
    }
    return o;
  });

  const stamp = new Date().toISOString().slice(0, 10);
  await sendWorkbook(res, buildWorkbook(rows), `products-${stamp}.xlsx`);
});
