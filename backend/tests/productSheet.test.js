import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import Product from "../models/productModel.js";
import { cellText, columnLetter, mapColumns, readRows, toNumber } from "../utils/excelCells.js";
import { autoDescription, makeNamesUnique, parseBrand, productName } from "../utils/productNaming.js";
import {
  SHEET_LOOKUP,
  buildProductSheet,
  categoryForNew,
  isExampleRow,
  missingForNew,
  productFromSheetRow,
} from "../utils/productSheet.js";

const HEADER_ROW = 2;

/** What the import sees in a sheet we made ourselves. */
const readSheet = async (file) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(file);
  const sheet = workbook.getWorksheet("Products");
  const headings = [];
  sheet.getRow(HEADER_ROW).eachCell((cell, col) => headings.push({ text: cellText(cell.value), col }));
  const { columns, unknownHeaders } = mapColumns(headings, SHEET_LOOKUP);
  return { workbook, sheet, columns, unknownHeaders, rows: readRows(sheet, HEADER_ROW, columns) };
};

const LAPTOP = {
  id: "66f000000000000000000001",
  name: "Dell Latitude 5320 (i5-1145G7, 16GB, 512GB SSD, Touch) – Carbon Black",
  brand: "Dell",
  model: "Latitude 5320",
  color: "Carbon Black",
  category: "Laptops",
  originalPrice: 95000,
  onlinePrice: 70000,
  price: 52500,
  stock: 0,
  images: ["https://img.test/1.jpg", "https://img.test/2.jpg"],
  processor: "Intel Core i5-1145G7",
  RAM: "16",
  storage: "1024",
  screenSize: "13.3",
  display: "FHD",
  s_type: "Touch",
  graphics: "Intel Iris Xe",
  os: "Windows 11 Pro",
  warranty: "1 Year",
  description: "Our own words about this laptop",
};

test("blank sheet: known headings, an example row that is not imported, photos kept in full quality", async () => {
  const file = await buildProductSheet();
  const { workbook, columns, unknownHeaders, rows } = await readSheet(file);

  assert.deepEqual(unknownHeaders, []);
  for (const key of ["brand", "model", "originalPrice", "onlinePrice", "price", "stock", "processor", "RAM", "storage"]) {
    assert.ok(columns[key], `${key} has a column`);
  }
  assert.equal(columns.photos.length, 4);
  assert.equal(columns.id, undefined);
  assert.equal(rows.length, 1);
  assert.ok(isExampleRow(rows[0].raw));
  assert.ok(workbook.getWorksheet("Kaise bharein"));

  const zip = await JSZip.loadAsync(file);
  assert.match(await zip.file("xl/workbook.xml").async("string"), /<workbookPr [^>]*autoCompressPictures="0"/);
});

test("a downloaded sheet reads back as the same product", async () => {
  const { rows, unknownHeaders } = await readSheet(await buildProductSheet([LAPTOP]));
  assert.deepEqual(unknownHeaders, []);
  assert.equal(rows.length, 1);

  const { raw } = rows[0];
  assert.equal(raw.id, LAPTOP.id);
  assert.deepEqual(raw.photos.map((cell) => cell.text), LAPTOP.images);

  const { data, category, errors, named } = productFromSheetRow(raw);
  const { id, images, category: expectedCategory, ...expected } = LAPTOP;
  assert.deepEqual(errors, []);
  assert.equal(category, expectedCategory);
  assert.ok(named);
  const stored = new Product(data); // the model turns "16GB" into "16" and "1TB" into "1024"
  assert.deepEqual(Object.fromEntries(Object.keys(expected).map((field) => [field, stored[field]])), expected);
});

test("names and descriptions the site made itself are not written out, so they follow later changes", async () => {
  const product = { ...LAPTOP, name: productName({ ...LAPTOP, line: "" }) };
  product.description = autoDescription(product);
  const { rows } = await readSheet(await buildProductSheet([product]));
  assert.equal(rows[0].raw.name, "");
  assert.equal(rows[0].raw.description, "");
  assert.equal(productFromSheetRow(rows[0].raw).name, product.name);
});

test("a row as people type it", () => {
  const { data, name, category, errors } = productFromSheetRow({
    brand: "dell",
    model: "Latitude  5320 Laptop",
    price: "₹52,500/-",
    originalPrice: "Rs. 95,000",
    stock: "3",
    processor: "i5 1145G7",
    RAM: "16 gb",
    storage: "1TB SSD",
    screenSize: '14" QHD+ Touch',
    os: "win 11 pro",
  });
  assert.deepEqual(errors, []);
  assert.equal(data.brand, "Dell");
  assert.equal(data.price, 52500);
  assert.equal(data.originalPrice, 95000);
  assert.equal(data.stock, 3);
  assert.equal(String(data.screenSize), "14");
  assert.equal(data.display, "QHD+");
  assert.equal(data.s_type, "Touch");
  assert.match(name, /^Dell Latitude 5320 \(.*16GB, 1TB SSD, Touch\)$/);
  assert.equal(category, "");
  assert.equal("onlinePrice" in data, false); // an empty cell never changes a stored product
});

test("mistakes are reported with the column's name", () => {
  const { errors } = productFromSheetRow({
    brand: "Dell",
    price: "abc",
    stock: "2.5",
    onlinePrice: "#REF!",
    s_type: "maybe",
  });
  assert.deepEqual(errors, [
    "Online Price: the cell shows #REF!",
    'Our Price: "abc" is not a valid number',
    'Quantity: "2.5" must be a whole number',
    'Touch: "maybe" is not allowed (use Yes or No)',
    "Model is empty",
  ]);
});

test("a new product must have brand, price, quantity, processor, RAM and SSD; quantity 0 counts", () => {
  assert.deepEqual(missingForNew({ model: "X" }), ["Brand", "Our Price", "Quantity", "Processor", "RAM", "SSD"]);
  assert.deepEqual(missingForNew({ brand: "HP", price: 1, stock: 0, processor: "i5", RAM: "8", storage: "256" }), []);
});

test("category from the Brand cell or the model", () => {
  assert.deepEqual(parseBrand("Alienware LT"), { brand: "Dell", line: "Alienware", category: "Laptops" });
  assert.equal(productFromSheetRow({ brand: "Dell DT", model: "Plus EC24250" }).category, "Desktops");
  assert.equal(categoryForNew({ data: { brand: "Dell", model: "OptiPlex 7090", name: "" } }), "Desktops");
  assert.equal(categoryForNew({ data: { brand: "HP", model: "EliteBook 840", name: "" } }), "Laptops");
});

test("same specifications give the same key, whatever the spacing", () => {
  const row = { brand: "Dell", model: "Latitude 5320", processor: "Intel Core i5-1145G7", RAM: "16", storage: "512" };
  const same = { ...row, brand: "DELL", model: "latitude-5320", RAM: "16GB", storage: "512 GB" };
  assert.equal(productFromSheetRow(row).key, productFromSheetRow(same).key);
  assert.notEqual(productFromSheetRow(row).key, productFromSheetRow({ ...row, RAM: "8" }).key);
});

test("products that would get the same name are told apart; typed names are left alone", () => {
  const groups = [
    { name: "Dell XPS 14", data: { screenSize: "14", display: "FHD" } },
    { name: "Dell XPS 14", data: { screenSize: "14.5", display: "OLED" } },
    { name: "Dell XPS 14", named: true, data: {} },
  ];
  makeNamesUnique(groups);
  assert.deepEqual(groups.map((group) => group.name), ['Dell XPS 14 (14" FHD)', 'Dell XPS 14 (14.5" OLED)', "Dell XPS 14"]);
});

test("numbers and column letters", () => {
  assert.equal(toNumber("₹1,08,300"), 108300);
  assert.equal(toNumber("Rs. 54990/-"), 54990);
  assert.ok(Number.isNaN(toNumber("abc")));
  assert.ok(Number.isNaN(toNumber("")));
  assert.deepEqual([1, 26, 27, 703].map(columnLetter), ["A", "Z", "AA", "AAA"]);
});
