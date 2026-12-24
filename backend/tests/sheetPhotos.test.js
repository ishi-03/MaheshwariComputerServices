import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { directPhotoUrl, photosOfRow, pictureCell, picturesByRow, plannedImages, planPhotos } from "../utils/sheetPhotos.js";

const EMU_PER_POINT = 12700;
const ROW = 60; // points, as in the shop's sheet

const sheetWithRows = () => {
  const workbook = new ExcelJS.Workbook();
  return { workbook, sheet: workbook.addWorksheet("Products", { properties: { defaultRowHeight: ROW } }) };
};
/** Picture from `top` points inside a row, `height` points high */
const placed = (row, top, height) => {
  const end = top + height;
  return {
    tl: { nativeRow: row - 1, nativeRowOff: top * EMU_PER_POINT, nativeCol: 8, nativeColOff: 1000 },
    br: {
      nativeRow: row - 1 + Math.floor(end / ROW),
      nativeRowOff: (end % ROW) * EMU_PER_POINT,
      nativeCol: 8,
      nativeColOff: 500000,
    },
  };
};
const picture = (col, text, extension = "png") => ({ col, buffer: Buffer.from(text), extension });

test("a photo belongs to the row it was pasted in", () => {
  const { sheet } = sheetWithRows();
  assert.deepEqual(pictureCell(sheet, placed(5, 3, 50)), { row: 5, col: 9 });
  assert.equal(pictureCell(sheet, placed(5, 3, 600)).row, 5); // a big photo covering ten rows
  assert.equal(pictureCell(sheet, placed(5, 55, 50)).row, 6); // starts at the very end of row 5
});

test("photos are found on the sheet by row", () => {
  const { workbook, sheet } = sheetWithRows();
  const id = workbook.addImage({ buffer: Buffer.from("photo"), extension: "png" });
  sheet.addImage(id, { tl: { nativeRow: 2, nativeRowOff: 0, nativeCol: 8, nativeColOff: 0 }, ext: { width: 80, height: 60 } });
  const rows = picturesByRow(workbook, sheet);
  assert.deepEqual([...rows.keys()], [3]);
  assert.equal(rows.get(3)[0].col, 9);
});

test("Google Drive share links become direct photo links", () => {
  const direct = "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKl";
  assert.equal(directPhotoUrl("https://drive.google.com/file/d/1AbCdEfGhIjKl/view?usp=sharing"), direct);
  assert.equal(directPhotoUrl("https://drive.google.com/open?id=1AbCdEfGhIjKl"), direct);
  assert.equal(directPhotoUrl("https://img.test/a.jpg"), "https://img.test/a.jpg");
});

test("photos come in column order; a pasted photo replaces the link under it; repeats are dropped", () => {
  const { photos, problems } = photosOfRow(
    [
      { col: 9, text: "https://img.test/old.jpg" },
      { col: 11, text: "https://img.test/3.jpg, https://img.test/4.jpg" },
      { col: 12, text: "https://img.test/3.jpg" },
    ],
    [picture(10, "second"), picture(9, "first")]
  );
  assert.deepEqual(problems, []);
  assert.deepEqual(
    photos.map(({ source }) => (Buffer.isBuffer(source) ? source.toString() : source)),
    ["first", "second", "https://img.test/3.jpg", "https://img.test/4.jpg"]
  );
});

test("things that are not photos are explained", () => {
  const { photos, problems } = photosOfRow(
    [{ col: 9, text: "front.jpg" }, { col: 10, text: "#VALUE!" }],
    [picture(11, "drawing", "emf")]
  );
  assert.deepEqual(photos, []);
  assert.match(problems[0], /"front\.jpg" is not a photo/);
  assert.match(problems[1], /Place over Cells/);
  assert.match(problems[2], /emf/);
});

test("importing the same photos again uploads nothing", () => {
  const { photos } = photosOfRow([{ col: 9, text: "https://img.test/a.jpg" }], [picture(10, "pasted")]);
  const product = { _id: "p1", images: [] };
  const first = planPhotos(product, photos);
  assert.equal(first.added, 2);

  // The upload names each photo after its id, which is how it is recognised later
  const images = first.photos.map(({ id }) => `https://res.cloudinary.com/shop/image/upload/v1/products/${id}.png`);
  const again = planPhotos({ ...product, images }, photos);
  assert.deepEqual([again.added, again.removed, again.changed], [0, 0, false]);

  const swapped = planPhotos({ ...product, images }, [...photos].reverse());
  assert.deepEqual([swapped.added, swapped.removed, swapped.changed], [0, 0, true]);
  assert.deepEqual(plannedImages({ ...product, images }, swapped), [...images].reverse());
});

test("a failed upload never costs a product the photos it has", () => {
  const { photos } = photosOfRow([], [picture(9, "new")]);
  const product = { _id: "p1", images: ["https://img.test/current.jpg"] };
  const plan = planPhotos(product, photos);
  assert.deepEqual([plan.added, plan.removed], [1, 1]);
  assert.deepEqual(plannedImages(product, plan), ["https://img.test/current.jpg"]);

  plan.photos[0].url = "https://img.test/new.jpg"; // uploaded: it replaces the old one
  assert.deepEqual(plannedImages(product, plan), ["https://img.test/new.jpg"]);
});
