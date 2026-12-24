// Supplier lot sheets: one row per unit. Units with the same configuration become one product, and its stock
// grows by the number of units. Service tags keep a unit from being counted twice; without them, a lot that
// was imported before is only imported again when the admin confirms.

import Product from "../models/productModel.js";
import { RestockHistory } from "../models/restockHistoryModel.js";
import { cellText, columnLetter, isExcelError, readRows, toNumber } from "../utils/excelCells.js";
import { httpError } from "../utils/httpError.js";
import { looksLikeServiceTags, normalizeServiceTag, productFromLotRow } from "../utils/lotSheet.js";
import { photosOfRow, picturesByRow, planPhotos } from "../utils/sheetPhotos.js";
import {
  categoryResolver,
  checkRowCount,
  countBy,
  logUnitsReceived,
  matchByName,
  priceNotes,
  rupees,
  tidyLotProduct,
  uploadPhotos,
  validateOrSave,
} from "./importHelpers.js";

// Spec fields filled in on an existing product only when it has no value yet,
// so corrections made in the admin panel are kept
const FILL_IF_EMPTY = ["model", "processor", "RAM", "storage", "screenSize", "display", "os", "graphics", "color", "warranty"];

/**
 * A sheet whose "Service Tag" heading is missing or mistyped: the first other column holding one tag-like
 * value per unit -> { col, letter, heading }, or null.
 */
function guessServiceTagColumn(sheet, headerRow, columns) {
  const used = new Set(Object.values(columns).flat());
  const units = [];
  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const filled = (key) => Boolean(columns[key]) && cellText(row.getCell(columns[key]).value) !== "";
    if (filled("model") || filled("specification")) units.push(row);
  }
  if (units.length < 2) return null;
  for (let col = 1; col <= sheet.columnCount; col++) {
    if (used.has(col)) continue;
    if (looksLikeServiceTags(units.map((row) => cellText(row.getCell(col).value)))) {
      return { col, letter: columnLetter(col), heading: cellText(sheet.getRow(headerRow).getCell(col).value) };
    }
  }
  return null;
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Earlier Excel imports of the same lot (or, if the sheet has no lot column, of the same file), read from the
 * notes in the restock log -> { lots, lastDate, units }, or null.
 */
async function findEarlierImport(lots, fileName) {
  let patterns = [];
  if (lots.length) {
    patterns = lots.map((lot) => new RegExp(`^Excel import.* · Lot (?:.*, )?${escapeRegex(lot)}(?:,|$)`, "i"));
  } else if (fileName) {
    patterns = [new RegExp(`^Excel import: ${escapeRegex(fileName)}(?: · |$)`, "i")];
  }
  if (!patterns.length) return null;
  const entries = await RestockHistory.find({ note: { $in: patterns } }).select("date quantity").sort({ date: -1 }).lean();
  if (!entries.length) return null;
  return { lots, lastDate: entries[0].date, units: entries.reduce((sum, e) => sum + (e.quantity || 0), 0) };
}

const indianDateTime = (date) =>
  new Date(date).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const newGroup = (product) => ({
  ...product,
  rows: [],
  tags: [],
  untagged: 0, // units without a service tag
  prices: [],
  onlinePrices: [],
  mrps: [],
  lots: new Set(),
  lotOfTag: new Map(),
  untaggedLots: new Set(),
  photos: [],
  problems: [],
});

/** One row's amounts. The selling price falls back to the other two when its cell is empty. */
function readPrices(raw) {
  const text = raw.price || raw.onlinePrice || raw.originalPrice || "";
  const price = toNumber(text);
  if (!text) return { error: "Price is empty" };
  if (!(price > 0)) return { error: `Price "${text}" is not a valid amount` };
  return { price, onlinePrice: toNumber(raw.onlinePrice || ""), originalPrice: toNumber(raw.originalPrice || "") };
}

/** Rows -> one group per configuration, plus a result for every row that can't be used. */
function groupUnits(units, pictures) {
  const failed = [];
  const groups = new Map(); // configuration key -> group
  const rowOfTag = new Map();

  for (const { rowNumber, raw } of units) {
    const tag = normalizeServiceTag(raw.serviceTag);
    const product = productFromLotRow(raw);
    const prices = readPrices(raw);
    const errors = [
      tag && rowOfTag.has(tag) && `Service tag ${tag} is also in row ${rowOfTag.get(tag)}`,
      isExcelError(raw.model || "") && `Model: the cell shows ${raw.model}`,
      prices.error,
      ...(product.errors || []),
    ].filter(Boolean);
    if (errors.length) {
      failed.push({ row: rowNumber, name: [tag, raw.model].filter(Boolean).join(" · "), status: "error", errors });
      continue;
    }

    if (!groups.has(product.key)) groups.set(product.key, newGroup(product));
    const group = groups.get(product.key);
    group.rows.push(rowNumber);
    group.prices.push(Math.round(prices.price));
    if (prices.onlinePrice > 0) group.onlinePrices.push(Math.round(prices.onlinePrice));
    if (prices.originalPrice > 0) group.mrps.push(Math.round(prices.originalPrice));
    if (tag) {
      rowOfTag.set(tag, rowNumber);
      group.tags.push(tag);
      if (raw.lot) group.lotOfTag.set(tag, raw.lot);
    } else {
      group.untagged += 1;
      if (raw.lot) group.untaggedLots.add(raw.lot);
    }
    if (raw.lot) group.lots.add(raw.lot);

    const { photos, problems } = photosOfRow(raw.photos, pictures.get(rowNumber));
    group.photos.push(...photos.filter((photo) => !group.photos.some((p) => p.fingerprint === photo.fingerprint)));
    group.problems.push(...problems);
  }
  return { groups: [...groups.values()], failed, tags: [...rowOfTag.keys()] };
}

/**
 * The stored product of each group: one from an earlier lot sheet with the same configuration, or one with the
 * same name that didn't come from a lot sheet -> Map(group -> product)
 */
async function matchProducts(groups) {
  const keys = groups.map((group) => group.key);
  const products = await Product.find({ importKey: { $in: keys } }).select("+importKey +serviceTags");
  const byKey = new Map(products.map((product) => [product.importKey, product]));
  const matches = new Map(groups.filter((group) => byKey.has(group.key)).map((group) => [group, byKey.get(group.key)]));
  await matchByName(groups, matches, (product) => !product.importKey);
  return matches;
}

/** Which stored product already has a unit: Map(service tag -> product) */
async function findTagHolders(tags) {
  if (!tags.length) return new Map();
  const products = await Product.find({ serviceTags: { $in: tags } }).select("name +serviceTags").lean();
  return new Map(products.flatMap((product) => product.serviceTags.map((tag) => [tag, product])));
}

const highest = (amounts) => (amounts.length ? Math.max(...amounts) : undefined);

/** Puts a group's units and prices on the stored product, or on a new one -> { result } or a complete write. */
async function prepareWrite(group, stored, tagHolders, categories) {
  const notes = [...group.problems];
  if (group.notes.length) notes.push(`Not recognised in Full Specification, so left out: ${group.notes.join(", ")}`);

  // Units already in stock (an earlier import of this sheet) are not added again
  const newTags = [];
  const elsewhere = [];
  for (const tag of group.tags) {
    const holder = tagHolders.get(tag);
    if (!holder) newTags.push(tag);
    else if (!stored || !holder._id.equals(stored._id)) elsewhere.push(`${tag} (${holder.name})`);
  }
  if (elsewhere.length) notes.push(`Already in another product, not added: ${elsewhere.join(", ")}`);
  const added = newTags.length + group.untagged;
  const lots = [...new Set([...newTags.map((tag) => group.lotOfTag.get(tag)).filter(Boolean), ...group.untaggedLots])];

  const price = highest(group.prices);
  const onlinePrice = highest(group.onlinePrices);
  const originalPrice = highest(group.mrps);
  if (new Set(group.prices).size > 1) {
    notes.push(`Units have different prices (${rupees(Math.min(...group.prices))} – ${rupees(price)}); using ${rupees(price)}`);
  }

  const result = { row: group.rows[0], rows: group.rows, name: stored?.name || group.name, status: "created", notes, added };
  const failed = (error) => ({ result: { ...result, status: "error", errors: [error] } });

  let doc = stored;
  let category = {};
  if (stored) {
    if (stored.price !== price) result.previousPrice = stored.price;
    if (added) result.previousStock = stored.stock;
    for (const key of FILL_IF_EMPTY) if (!stored[key] && group.data[key]) stored[key] = group.data[key];
    stored.set({ ...tidyLotProduct(stored), importKey: group.key, price });
    if (onlinePrice) stored.onlinePrice = onlinePrice;
    if (originalPrice) stored.originalPrice = originalPrice;
    if (newTags.length) stored.serviceTags = [...(stored.serviceTags || []), ...newTags];
  } else {
    if (added === 0) return failed("All units of this product are already in other products");
    category = await categories.resolve(group.category);
    if (category.error) return failed(category.error);
    doc = new Product({
      ...group.data,
      category: category.id,
      price,
      onlinePrice,
      originalPrice,
      stock: added,
      serviceTags: newTags.length ? newTags : undefined,
      importKey: group.key,
    });
  }

  // Photos added in the admin panel are kept
  const photoPlan = group.photos.length && !doc.images.length ? planPhotos(doc, group.photos) : null;
  notes.push(...priceNotes(doc));
  Object.assign(result, {
    stock: stored ? stored.stock + added : added,
    price,
    originalPrice: doc.originalPrice,
    onlinePrice: doc.onlinePrice,
    photos: photoPlan ? photoPlan.photos.length : doc.images.length,
    newPhotos: photoPlan?.added || 0,
  });
  if (stored) {
    result.status = added || photoPlan || doc.isModified() ? "updated" : "unchanged";
    if (added) doc.$inc("stock", added); // atomic: orders may change stock meanwhile
  }
  return { result, doc, photoPlan, pendingCategory: Boolean(category.pending), added, lots };
}

export async function importLotSheet(
  { workbook, sheet, headerRow, columns, unknownHeaders },
  { dryRun, fileName, allowRepeat }
) {
  // Service Tag heading missing or overwritten: find the tags by their values
  const guess = columns.serviceTag ? null : guessServiceTagColumn(sheet, headerRow, columns);
  const allColumns = guess ? { ...columns, serviceTag: guess.col } : columns;
  const hasServiceTags = Boolean(allColumns.serviceTag);

  // Rows with only numbers (e.g. totals) are not units
  const units = readRows(sheet, headerRow, allColumns).filter(
    ({ raw }) => raw.model || raw.specification || raw.serviceTag
  );
  checkRowCount(units.length, "No units found under the header row");

  // Without service tags, units already in stock look new: a lot imported before needs the admin's confirmation
  const fileLots = [...new Set(units.map(({ raw }) => raw.lot).filter(Boolean))];
  const earlierImport = hasServiceTags ? null : await findEarlierImport(fileLots, fileName);
  if (earlierImport && !dryRun && !allowRepeat) {
    const what = fileLots.length ? `Lot ${fileLots.join(", ")}` : `"${fileName}"`;
    throw httpError(
      409,
      `${what} was already imported on ${indianDateTime(earlierImport.lastDate)} (${earlierImport.units} units). ` +
        "This sheet has no Service Tag column, so importing it again adds the same units to stock again. " +
        "Add the Service Tag column, or confirm that these are new units."
    );
  }

  const { groups, failed, tags } = groupUnits(units, picturesByRow(workbook, sheet));
  const [stored, tagHolders, categories] = await Promise.all([
    matchProducts(groups),
    findTagHolders(tags),
    categoryResolver(dryRun),
  ]);

  const results = [...failed];
  const writes = [];
  for (const group of groups) {
    const write = await prepareWrite(group, stored.get(group), tagHolders, categories);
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
    format: "lot",
    unknownHeaders: unknownHeaders.filter((text) => text !== guess?.heading),
    totalRows: units.length,
    products: groups.length,
    created: countBy(results, "created"),
    updated: countBy(results, "updated"),
    unchanged: countBy(results, "unchanged"),
    failed: countBy(results, "error"),
    unitsAdded: ready.reduce((sum, write) => sum + write.added, 0),
    photos,
    notes: [],
    hasServiceTags,
    serviceTagGuess: guess && { column: guess.letter, heading: guess.heading },
    earlierImport,
    lots: [...new Set(groups.flatMap((group) => [...group.lots]))],
    createdCategories: categories.created,
    results: results.sort((a, b) => a.row - b.row),
  };
}
