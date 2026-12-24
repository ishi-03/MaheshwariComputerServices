// The shop's own sheet: one row per product. A stored product is found by the hidden ID of a downloaded sheet,
// or by its name. Quantity is the total in stock, so importing the same file again changes nothing.

import Product from "../models/productModel.js";
import { readRows } from "../utils/excelCells.js";
import { autoDescription, nameKey } from "../utils/productNaming.js";
import { SHEET_COLUMNS, categoryForNew, isExampleRow, missingForNew, productFromSheetRow } from "../utils/productSheet.js";
import { photosOfRow, picturesByRow, planPhotos } from "../utils/sheetPhotos.js";
import {
  categoryResolver,
  checkRowCount,
  countBy,
  logUnitsReceived,
  matchByName,
  photoNotes,
  priceNotes,
  tidyLotProduct,
  uploadPhotos,
  validateOrSave,
} from "./importHelpers.js";

const PRICES = ["price", "originalPrice", "onlinePrice"];
const PRODUCT_ID = /^[a-f\d]{24}$/;

/** Adds a row about the same product: its quantity is added, and the highest prices are used. */
function mergeRow(group, { rowNumber, id, product, photos, problems }) {
  const { data } = group;
  for (const [key, value] of Object.entries(product.data)) {
    if (data[key] === undefined) data[key] = value;
    else if (key === "stock") data.stock += value;
    else if (PRICES.includes(key) && data[key] !== value) {
      data[key] = Math.max(data[key], value);
      group.pricesDiffer = true;
    }
  }
  group.category = group.category || product.category;
  group.id = group.id || id;
  group.rows.push(rowNumber);
  group.photos.push(...photos.filter((photo) => !group.photos.some((p) => p.fingerprint === photo.fingerprint)));
  group.notes.push(...problems);
}

/** Rows -> one group per product, plus a result for every row that can't be used. */
function groupRows(rows, pictures) {
  const failed = [];
  const groups = [];
  const byName = new Map(); // nameKey -> groups with that name

  for (const { rowNumber, raw } of rows) {
    const product = productFromSheetRow(raw);
    const id = PRODUCT_ID.test(raw.id) ? raw.id : "";
    const row = { rowNumber, id, product, ...photosOfRow(raw.photos, pictures.get(rowNumber)) };
    const fail = (errors) => failed.push({ row: rowNumber, name: product.name || raw.brand || "", status: "error", errors });
    if (product.errors.length) {
      fail(product.errors);
      continue;
    }

    const sameName = byName.get(nameKey(product.name)) || [];
    const maySame = sameName.filter((g) => !g.id || !id || g.id === id); // different IDs are different products
    const group = maySame.find((g) => g.key === product.key);
    if (group) {
      mergeRow(group, row);
    } else if (maySame.length && (product.named || maySame[0].named)) {
      fail([`Row ${maySame[0].rows[0]} has the same Product Name but other details. Clear the Product Name in one of them`]);
    } else {
      const created = { ...product, id, rows: [rowNumber], photos: row.photos, notes: row.problems };
      groups.push(created);
      byName.set(nameKey(product.name), [...sameName, created]);
    }
  }

  for (const group of groups) {
    if (group.rows.length < 2) continue;
    group.notes.unshift(
      `Rows ${group.rows.join(", ")} are the same product, so their quantities were added` +
        (group.pricesDiffer ? " and the highest price is used" : "")
    );
  }
  return { groups, failed };
}

/** Stored products of the groups -> Map(group -> product) */
async function matchProducts(groups) {
  const ids = groups.map((group) => group.id).filter(Boolean);
  const products = ids.length ? await Product.find({ _id: { $in: ids } }).select("+importKey") : [];
  const matches = new Map();
  for (const product of products) {
    // A copied row has the same ID: the row that still describes the product keeps it
    const claims = groups.filter((group) => group.id === product.id);
    matches.set(claims.find((group) => nameKey(group.name) === nameKey(product.name)) || claims[0], product);
  }
  await matchByName(groups, matches);
  return matches;
}

/** Puts a group's values on the stored product, or on a new one -> { result } or a complete write. */
async function prepareWrite(group, stored, categories) {
  const result = { row: group.rows[0], rows: group.rows, name: group.name, status: "created", notes: group.notes };
  const failed = (errors) => ({ result: { ...result, status: "error", errors } });

  if (!stored) {
    const missing = missingForNew(group.data);
    if (missing.length) return failed(missing.map((heading) => `${heading} is empty`));
  }
  const categoryName = group.category || (stored ? "" : categoryForNew(group));
  const category = categoryName ? await categories.resolve(categoryName) : {};
  if (category.error) return failed([category.error]);

  const doc = stored || new Product();
  const before = { stock: doc.stock, price: doc.price };
  const describe = !stored || stored.description === autoDescription(stored); // keep it in step with the specifications
  if (stored) doc.set(tidyLotProduct(stored));
  doc.set(group.data);
  if (category.id) doc.category = category.id;
  if (describe && !group.data.description) doc.description = autoDescription(doc);
  const photoPlan = group.photos.length ? planPhotos(doc, group.photos) : null;

  result.notes.push(...priceNotes(doc));
  Object.assign(result, {
    stock: doc.stock,
    price: doc.price,
    originalPrice: doc.originalPrice,
    onlinePrice: doc.onlinePrice,
    photos: photoPlan ? photoPlan.photos.length : doc.images.length,
    newPhotos: photoPlan?.added || 0,
  });

  if (stored) {
    result.changes = SHEET_COLUMNS.filter((column) => doc.isModified(column.key)).map((column) => column.header);
    if (category.pending) result.changes.push("Category");
    if (photoPlan?.changed) {
      result.changes.push("Photos");
      result.notes.push(...photoNotes(photoPlan));
    }
    if (doc.stock !== before.stock) result.previousStock = before.stock;
    if (doc.price !== before.price) result.previousPrice = before.price;
    result.status = result.changes.length ? "updated" : "unchanged";
  }
  return {
    result,
    doc,
    photoPlan,
    pendingCategory: Boolean(category.pending),
    added: doc.stock - (stored ? before.stock : 0),
  };
}

/** Things the admin should know about the sheet itself. */
function sheetNotes(rows, pictures, headerRow) {
  const example = rows.find(({ raw }) => isExampleRow(raw));
  const withData = new Set(rows.map((row) => row.rowNumber));
  const stray = [...pictures.keys()].filter((row) => row > headerRow && !withData.has(row)).sort((a, b) => a - b);
  return [
    example && `Row ${example.rowNumber} is the example, so it was skipped.`,
    stray.length > 0 && `Photos near row ${stray.join(", ")} are not next to a product, so they were skipped.`,
  ].filter(Boolean);
}

export async function importProductSheet({ workbook, sheet, headerRow, columns }, { dryRun, fileName }) {
  const pictures = picturesByRow(workbook, sheet);
  const rows = readRows(sheet, headerRow, columns);
  const productRows = rows.filter(({ raw }) => !isExampleRow(raw));
  checkRowCount(productRows.length, "No products found in this sheet. Fill one product per row under the headings.");

  const { groups, failed } = groupRows(productRows, pictures);
  const [stored, categories] = await Promise.all([matchProducts(groups), categoryResolver(dryRun)]);

  const results = [...failed];
  const writes = [];
  for (const group of groups) {
    const write = await prepareWrite(group, stored.get(group), categories);
    results.push(write.result);
    if (write.doc && write.result.status !== "unchanged") writes.push(write);
  }

  await validateOrSave(writes, dryRun);
  const ready = writes.filter((write) => !write.failed);
  let photos = ready.reduce((sum, write) => sum + write.result.newPhotos, 0);
  if (!dryRun) {
    await logUnitsReceived(ready, fileName);
    photos = await uploadPhotos(ready);
  }

  return {
    format: "products",
    totalRows: productRows.length,
    created: countBy(results, "created"),
    updated: countBy(results, "updated"),
    unchanged: countBy(results, "unchanged"),
    failed: countBy(results, "error"),
    photos,
    notes: sheetNotes(rows, pictures, headerRow),
    createdCategories: categories.created,
    results: results.sort((a, b) => a.row - b.row),
  };
}
