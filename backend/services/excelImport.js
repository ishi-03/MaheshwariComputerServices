// Reads an uploaded Excel or CSV file, recognises its format by its headings, and runs the matching import.

import { Readable } from "node:stream";
import ExcelJS from "exceljs";
import { cellText, mapColumns } from "../utils/excelCells.js";
import { httpError } from "../utils/httpError.js";
import { LOT_LOOKUP } from "../utils/lotSheet.js";
import { SHEET_LOOKUP } from "../utils/productSheet.js";
import { importLotSheet } from "./lotSheetImport.js";
import { importProductSheet } from "./productSheetImport.js";

const HEADER_SCAN_ROWS = 15; // headings may sit below a title or section names

async function readWorkbook({ originalname, buffer }) {
  const workbook = new ExcelJS.Workbook();
  try {
    if (/\.csv$/i.test(originalname)) await workbook.csv.read(Readable.from(buffer));
    else await workbook.xlsx.load(buffer);
  } catch {
    throw httpError(400, "Could not read the file. Save it as .xlsx or .csv and try again.");
  }
  if (!workbook.worksheets.length) throw httpError(400, "The file has no sheets");
  return workbook;
}

const headingCells = (row) => {
  const cells = [];
  row.eachCell((cell, col) => {
    const text = cellText(cell.value);
    if (text) cells.push({ text, col });
  });
  return cells;
};

/**
 * Looks for the heading row in the first rows of every sheet.
 * A supplier lot sheet has one "Full Specification" column; the shop's sheet has a column for each specification.
 * -> { format, sheet, headerRow, columns, unknownHeaders }, or null
 */
function findHeader(workbook) {
  let best = null;
  for (const sheet of workbook.worksheets) {
    const last = Math.min(sheet.rowCount, HEADER_SCAN_ROWS);
    for (let headerRow = 1; headerRow <= last; headerRow++) {
      const cells = headingCells(sheet.getRow(headerRow));
      const products = mapColumns(cells, SHEET_LOOKUP);
      const lot = mapColumns(cells, LOT_LOOKUP);
      if (lot.columns.specification && (lot.columns.model || lot.columns.make) && !products.columns.processor) {
        return { format: "lot", sheet, headerRow, ...lot };
      }
      const { name, brand, model } = products.columns;
      const known = Object.keys(products.columns).length;
      if ((name || (brand && model)) && known >= 3 && known > (best?.known || 0)) {
        best = { format: "products", sheet, headerRow, known, ...products };
      }
    }
  }
  return best;
}

/** options = { dryRun, allowRepeat }. dryRun checks every row without saving anything. */
export async function importExcel(file, options) {
  const workbook = await readWorkbook(file);
  const header = findHeader(workbook);
  if (!header) {
    throw httpError(400, "Could not find the column headings (Brand, Model, Our Price...). Download the blank sheet and fill that one.");
  }
  const run = header.format === "lot" ? importLotSheet : importProductSheet;
  const summary = await run({ workbook, ...header }, { ...options, fileName: file.originalname });
  return { dryRun: options.dryRun, sheetName: header.sheet.name, unknownHeaders: header.unknownHeaders, ...summary };
}
