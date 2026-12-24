// Steps shared by both Excel imports: the shop's product sheet and supplier lot sheets.
//
// Each import turns its rows into `writes`, one per product to save:
//   { result, doc, pendingCategory, added, lots, photoPlan }
//     result          what the import page shows for the product; errors and notes are added to it
//     pendingCategory true in a dry run when the category doesn't exist yet
//     added           units that come into stock

import Category from "../models/categoryModel.js";
import Product from "../models/productModel.js";
import { RestockHistory } from "../models/restockHistoryModel.js";
import { uploadPhoto } from "../utils/cloudinaryImages.js";
import { mapWithConcurrency } from "../utils/concurrency.js";
import { httpError } from "../utils/httpError.js";
import { makeNamesUnique, nameKey } from "../utils/productNaming.js";
import { directPhotoUrl, plannedImages } from "../utils/sheetPhotos.js";

const NAME_COLLATION = { locale: "en", strength: 2 }; // case-insensitive, matches the name index
const MAX_ROWS = 2000;
const SAVE_CONCURRENCY = 8;
const UPLOAD_CONCURRENCY = 6;
const SMALL_PHOTO = 400; // pixels; the product page shows photos about 560 wide

export const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const countBy = (results, status) => results.filter((r) => r.status === status).length;

export function checkRowCount(count, emptyMessage) {
  if (count === 0) throw httpError(400, emptyMessage);
  if (count > MAX_ROWS) throw httpError(400, `Too many rows (${count}). Max ${MAX_ROWS} per import.`);
}

/**
 * Finds the stored product of every group that has none yet, by its name (upper/lower case doesn't matter).
 * Groups that stay new get a name no other product uses.
 *   matches  Map(group -> product) of the matches made already; the new ones are added to it
 *   mayMatch product -> false when a product with the same name is a different one
 */
export async function matchByName(groups, matches, mayMatch = () => true) {
  const rest = groups.filter((group) => !matches.has(group));
  if (!rest.length) return;
  makeNamesUnique(rest);
  const products = await Product.find({ name: { $in: [...new Set(rest.map((group) => group.name))] } })
    .collation(NAME_COLLATION)
    .select("+importKey +serviceTags");
  const byName = new Map(products.map((product) => [nameKey(product.name), product]));
  const taken = new Set([...matches.values()].map((product) => product.id));
  for (const group of rest) {
    const product = byName.get(nameKey(group.name));
    if (!product || taken.has(product.id) || !mayMatch(product)) continue;
    matches.set(group, product);
    taken.add(product.id);
  }
  makeNamesUnique(
    rest.filter((group) => !matches.has(group)),
    new Set(byName.keys())
  );
}

/**
 * Category names -> ids. Matching ignores case and a plural "s" ("Laptop" = "Laptops").
 * Missing categories are created on a real import; a dry run only lists them.
 */
export async function categoryResolver(dryRun) {
  const key = (name) => name.toLowerCase().replace(/s$/, "");
  const byKey = new Map((await Category.find({}).lean()).map((category) => [key(category.name.trim()), category]));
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
        byKey.set(key(name), { pending: true });
        return { pending: true };
      }
      const category = await Category.create({ name });
      byKey.set(key(name), category);
      return { id: category._id };
    },
  };
}

// "Model: AC16250\nProcessor: ...\n\nSpecification: 5 - Core Gen 210H | 16GB (2X8GB) | ..."
const SPECIFICATION_LIST = /^Model: .*\r?\n[\s\S]*\r?\n\r?\nSpecification: .*$/;

/**
 * Corrections for a product saved by an earlier version of the lot import, which stored the sheet's Online Price
 * as the MRP, and the specifications a second time as the detailed description -> the fields to change
 */
export function tidyLotProduct({ importKey, originalPrice, onlinePrice, detailedDescription }) {
  if (!importKey) return {};
  return {
    ...(originalPrice && onlinePrice === undefined && { onlinePrice: originalPrice, originalPrice: 0 }),
    ...(SPECIFICATION_LIST.test(detailedDescription) && { detailedDescription: "" }),
  };
}

/** Prices worth a second look before importing; they don't stop the import. */
export function priceNotes({ price, originalPrice, onlinePrice }) {
  if (!(price > 0)) return ["Our Price is 0"];
  return [
    originalPrice > 0 && originalPrice < price && "MRP is lower than Our Price, so the website won't show it",
    onlinePrice > 0 && onlinePrice < price && "Online Price is lower than Our Price, so the website won't show it",
  ].filter(Boolean);
}

export const photoNotes = ({ removed }) =>
  removed ? [`${removed} current photo${removed > 1 ? "s" : ""} not in this row will be removed`] : [];

const errorMessages = (err) =>
  err?.errors ? Object.values(err.errors).map((e) => e.message) : [err?.message || "Could not save"];

/** Validates (dry run) or saves the products, a few at a time; failures become row errors. */
export async function validateOrSave(writes, dryRun) {
  await mapWithConcurrency(writes, SAVE_CONCURRENCY, async (write) => {
    try {
      if (dryRun) await write.doc.validate(write.pendingCategory ? { pathsToSkip: ["category"] } : undefined);
      else await write.doc.save();
    } catch (err) {
      write.failed = true;
      write.result.status = "error";
      write.result.errors = errorMessages(err);
    }
  });
}

/**
 * Uploads the new photos of the saved products, then saves each product's photos -> number of photos uploaded.
 * A photo that can't be uploaded becomes a note on its row; that product keeps the photos it had.
 */
export async function uploadPhotos(writes) {
  const planned = writes.filter((write) => !write.failed && write.photoPlan);
  const uploads = planned.flatMap((write) =>
    write.photoPlan.photos.filter((photo) => !photo.url).map((photo) => ({ photo, notes: write.result.notes }))
  );
  await mapWithConcurrency(uploads, UPLOAD_CONCURRENCY, async ({ photo, notes }) => {
    try {
      const source = typeof photo.source === "string" ? directPhotoUrl(photo.source) : photo.source;
      const { url, width, height } = await uploadPhoto(source, photo.id);
      photo.url = url;
      if (Math.max(width, height) < SMALL_PHOTO) {
        notes.push(`A photo is small (${width} × ${height} pixels) and may look blurry. Use a bigger one`);
      }
    } catch (err) {
      console.error("Photo upload failed:", err?.message);
      notes.push(`A photo could not be added: ${err?.message || "upload failed"}`);
    }
  });
  await mapWithConcurrency(planned, SAVE_CONCURRENCY, async ({ doc, photoPlan, result }) => {
    const images = plannedImages(doc, photoPlan);
    await Product.updateOne({ _id: doc._id }, { $set: { images } });
    result.photos = images.length;
  });
  return uploads.filter(({ photo }) => photo.url).length;
}

const restockNote = (fileName, lots = []) =>
  [`Excel import${fileName ? `: ${fileName}` : ""}`, lots.length && `Lot ${lots.join(", ")}`]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 200);

/** Adds the units that came into stock to the restock history, like a manual restock. */
export async function logUnitsReceived(writes, fileName) {
  const entries = writes
    .filter((write) => !write.failed && write.added > 0)
    .map((write) => ({ product: write.doc._id, quantity: write.added, note: restockNote(fileName, write.lots) }));
  if (entries.length) await RestockHistory.insertMany(entries);
}
