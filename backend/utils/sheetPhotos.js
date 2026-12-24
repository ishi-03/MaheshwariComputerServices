// Product photos in an Excel sheet: pictures pasted on a product's row, and photo links typed in its cells.

import { createHash } from "node:crypto";
import { isExcelError } from "./excelCells.js";

const EMU_PER_POINT = 12700; // Excel measures picture positions in EMU
const EMU_PER_PIXEL = 9525;
const PIXELS_PER_CHARACTER = 7; // column widths are in characters
const DEFAULT_ROW_POINTS = 15;
const DEFAULT_COLUMN_CHARACTERS = 9;

const PICTURE_TYPES = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "tif", "tiff"]);
const MAX_PICTURE_BYTES = 10 * 1024 * 1024; // Cloudinary's limit for one image

const rowSize = (sheet) => (index) =>
  (sheet.findRow(index + 1)?.height || sheet.properties?.defaultRowHeight || DEFAULT_ROW_POINTS) * EMU_PER_POINT;
const columnSize = (sheet) => (index) =>
  (sheet.getColumn(index + 1).width || DEFAULT_COLUMN_CHARACTERS) * PIXELS_PER_CHARACTER * EMU_PER_PIXEL;

/** Distance from (start, startOffset) to (end, endOffset) along rows or columns. */
const distance = (start, startOffset, end, endOffset, sizeOf) => {
  let length = endOffset - startOffset;
  for (let i = start; i < end; i++) length += sizeOf(i);
  return length;
};

/**
 * The row (or column) a picture belongs to: the one its top left corner is in, or the next one when the
 * picture was dropped slightly too early. Only the first cell's worth of the picture counts, so a big photo
 * that covers many rows still belongs to the row it was pasted in.
 */
const cellIndex = (start, offset, length, sizeOf) => {
  const size = sizeOf(start);
  return offset + Math.min(length, size) / 2 > size ? start + 1 : start;
};

/** Where a picture sits -> { row, col } (1-based) */
export function pictureCell(sheet, { tl, br, ext }) {
  const rows = rowSize(sheet);
  const columns = columnSize(sheet);
  const height = br ? distance(tl.nativeRow, tl.nativeRowOff, br.nativeRow, br.nativeRowOff, rows) : (ext?.height || 0) * EMU_PER_PIXEL;
  const width = br ? distance(tl.nativeCol, tl.nativeColOff, br.nativeCol, br.nativeColOff, columns) : (ext?.width || 0) * EMU_PER_PIXEL;
  return {
    row: cellIndex(tl.nativeRow, tl.nativeRowOff, height, rows) + 1,
    col: cellIndex(tl.nativeCol, tl.nativeColOff, width, columns) + 1,
  };
}

/** Every picture on the sheet by row number: Map(5 -> [{ col, buffer, extension }]) */
export function picturesByRow(workbook, sheet) {
  const byRow = new Map();
  for (const { imageId, range } of sheet.getImages()) {
    const picture = workbook.getImage(Number(imageId));
    if (!picture?.buffer || !range?.tl) continue;
    const { row, col } = pictureCell(sheet, range);
    byRow.set(row, [...(byRow.get(row) || []), { col, buffer: picture.buffer, extension: picture.extension }]);
  }
  return byRow;
}

/** Google Drive share links open a web page: turn them into a link to the photo itself. */
export function directPhotoUrl(link) {
  const id =
    link.match(/drive\.google\.com\/file\/d\/([\w-]{10,})/)?.[1] ||
    link.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?(?:[^#]*&)?id=([\w-]{10,})/)?.[1];
  return id ? `https://drive.google.com/uc?export=download&id=${id}` : link;
}

/** A cell may hold several links, separated by commas, new lines, | or ; */
const splitLinks = (text) =>
  text
    .split(/[\n,|;]+/)
    .map((link) => link.trim())
    .filter(Boolean);

const fingerprint = (content) => createHash("sha1").update(content).digest("hex").slice(0, 16);

const pictureProblem = ({ buffer, extension }) => {
  if (!PICTURE_TYPES.has(String(extension).toLowerCase())) return `A photo is in a format websites can't show (${extension}). Use JPG or PNG`;
  if (buffer.length > MAX_PICTURE_BYTES) return "A photo is bigger than 10 MB";
  return "";
};

/**
 * The photos of one row in column order, so "Photo 1" comes first. A picture pasted over a cell replaces the link in it.
 * cells = [{ col, text }] from the photo columns, pictures = [{ col, buffer, extension }] placed on the row
 * -> { photos: [{ source: url | Buffer, fingerprint }], problems: [text] }
 */
export function photosOfRow(cells = [], pictures = []) {
  const found = [];
  const problems = [];
  const covered = new Set(pictures.map((picture) => picture.col));

  for (const { col, text } of cells) {
    if (covered.has(col)) continue;
    for (const link of splitLinks(text)) {
      if (/^https?:\/\/\S+$/i.test(link)) found.push({ col, source: link, fingerprint: fingerprint(link) });
      else if (isExcelError(link)) problems.push("A photo is inside its cell, where it can't be read. Right-click it in Excel and choose Place over Cells");
      else problems.push(`"${link.slice(0, 40)}" is not a photo. Paste the photo itself, or a link that starts with https://`);
    }
  }
  for (const picture of pictures) {
    const problem = pictureProblem(picture);
    if (problem) problems.push(problem);
    else found.push({ col: picture.col, source: picture.buffer, fingerprint: fingerprint(picture.buffer) });
  }

  const seen = new Set();
  const photos = found
    .sort((a, b) => a.col - b.col)
    .filter((photo) => !seen.has(photo.fingerprint) && seen.add(photo.fingerprint))
    .map(({ source, fingerprint: id }) => ({ source, fingerprint: id }));
  return { photos, problems };
}

/**
 * The photos in a row are the product's whole gallery, in that order. Photos it already has are found again by
 * their link or fingerprint, so importing the same sheet twice uploads nothing.
 * -> { photos: [{ id, source, url? }], added, removed, changed }   (url = already uploaded)
 */
export function planPhotos(product, photos) {
  const current = [...(product.images || [])];
  const planned = photos.map(({ source, fingerprint: print }) => {
    const id = `${product._id}-${print}`;
    return { id, source, url: current.find((image) => image === source || image.includes(id)) };
  });
  const kept = planned.map((photo) => photo.url);
  return {
    photos: planned,
    added: planned.filter((photo) => !photo.url).length,
    removed: current.filter((image) => !kept.includes(image)).length,
    changed: planned.length !== current.length || kept.some((url, i) => url !== current[i]),
  };
}

/** The product's images after the uploads. If one failed, the photos it already had stay too. */
export function plannedImages(product, { photos }) {
  const ready = photos.map((photo) => photo.url).filter(Boolean);
  if (ready.length === photos.length) return ready;
  return [...ready, ...(product.images || []).filter((image) => !ready.includes(image))];
}
