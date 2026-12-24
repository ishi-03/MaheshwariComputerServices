// Reading cells, headings and rows with exceljs. Shared by both Excel import formats.

/** Heading or choice reduced to its letters and digits: "Our Price (₹) *" -> "ourprice" */
export const norm = (text) =>
  String(text ?? "")
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]/g, "");

/** A cell's value as text. exceljs values can be rich text, hyperlinks, formulas, dates... */
export const cellText = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value.richText)) return value.richText.map((r) => r.text).join("");
    if ("result" in value) return cellText(value.result);
    if ("error" in value) return String(value.error); // "#REF!"
    if ("text" in value) return cellText(value.text);
    if ("hyperlink" in value) return String(value.hyperlink);
    return "";
  }
  return String(value).trim();
};

/** What Excel shows in a cell whose formula failed: "#REF!", "#N/A", "#VALUE!"... */
export const isExcelError = (text) => /^#(REF|VALUE|NAME|DIV\/0|NUM|NULL|N\/A|SPILL|CALC|FIELD|GETTING_DATA)[!?]?$/i.test(text);

/** A link typed in a cell, or the address behind a linked text. */
const linkText = (cell) => {
  const text = cellText(cell.value);
  return /^https?:/i.test(text) ? text : cell.hyperlink || text;
};

/** "₹1,08,300", "Rs. 54990/-" -> number; anything else -> NaN */
export const toNumber = (raw) => {
  const cleaned = String(raw).replace(/[₹$,\s]|rs\.?|inr|\/-/gi, "");
  const n = Number(cleaned);
  return cleaned !== "" && Number.isFinite(n) ? n : NaN;
};

/** 1 -> "A", 27 -> "AA" */
export const columnLetter = (n) => {
  let letters = "";
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) letters = String.fromCharCode(65 + ((x - 1) % 26)) + letters;
  return letters;
};

/** Every way a column's heading may be written -> its definition { key, header, aliases, multiple } */
export const headingLookup = (columns) => {
  const lookup = new Map();
  for (const column of columns) {
    for (const text of [column.header, column.key, ...(column.aliases || [])]) lookup.set(norm(text), column);
  }
  return lookup;
};

const findHeading = (lookup, text) => {
  const key = norm(text);
  if (lookup.has(key)) return lookup.get(key);
  const numbered = lookup.get(key.replace(/\d+$/, "")); // "Photo 2"
  return numbered?.multiple ? numbered : undefined;
};

/**
 * Which column number each known heading is in; unknown headings are listed.
 * Columns marked `multiple` (Photo 1, Photo 2...) give a list of column numbers.
 */
export function mapColumns(cells, lookup) {
  const columns = {};
  const unknownHeaders = [];
  for (const { text, col } of cells) {
    const def = findHeading(lookup, text);
    if (def?.multiple) columns[def.key] = [...(columns[def.key] || []), col];
    else if (def && !columns[def.key]) columns[def.key] = col;
    else unknownHeaders.push(text);
  }
  return { columns, unknownHeaders };
}

/**
 * Non-empty rows under the heading row, as { rowNumber, raw: { key: text } }.
 * `multiple` columns hold links and become a list of their filled cells: [{ col, text }].
 */
export function readRows(sheet, headerRow, columns) {
  const rows = [];
  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const raw = {};
    let hasData = false;
    for (const [key, position] of Object.entries(columns)) {
      if (Array.isArray(position)) {
        raw[key] = position.map((col) => ({ col, text: linkText(row.getCell(col)) })).filter((cell) => cell.text);
        if (raw[key].length) hasData = true;
      } else {
        raw[key] = cellText(row.getCell(position).value);
        if (raw[key] !== "") hasData = true;
      }
    }
    if (hasData) rows.push({ rowNumber: r, raw });
  }
  return rows;
}
