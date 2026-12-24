// Product specifications in one consistent form, whether they were typed in the admin form,
// filled in the detailed Excel template or read from a supplier's lot sheet.
// RAM, storage and screen size are stored as plain numbers in text ("16", "1024", "15.6"):
// RAM and storage in GB, screen size in inches.

const clean = (value) => (value === undefined || value === null ? "" : String(value).replace(/\s+/g, " ").trim());

const firstNumber = (text) => {
  const match = String(text).match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : NaN;
};

// 15.60 -> "15.6", 16 -> "16"
const numberText = (n) => String(Math.round(n * 100) / 100);

/* ───────────── Brand ───────────── */

export const KNOWN_BRANDS = ["Dell", "HP", "Lenovo", "Apple", "Asus", "Acer", "Microsoft", "Samsung", "MSI", "LG", "Other"];

// Product lines that name their brand: "Inspiron 14" is a Dell
const BRAND_BY_LINE = [
  [/\b(dell|inspiron|alienware|xps|latitude|vostro|precision|optiplex)\b/i, "Dell"],
  [/\b(hp|pavilion|elitebook|probook|envy|spectre|victus|omen|zbook|elitedesk|prodesk)\b/i, "HP"],
  [/\b(lenovo|thinkpad|thinkbook|ideapad|yoga|legion|loq|thinkcentre|ideacentre)\b/i, "Lenovo"],
  [/\b(apple|macbook|imac|mac\s?mini)\b/i, "Apple"],
  [/\b(asus|vivobook|zenbook|rog|tuf|expertbook)\b/i, "Asus"],
  [/\b(acer|aspire|nitro|predator|travelmate|extensa)\b/i, "Acer"],
  [/\b(microsoft|surface)\b/i, "Microsoft"],
  [/\b(samsung|galaxy\s?book)\b/i, "Samsung"],
  [/\bmsi\b/i, "MSI"],
  [/\blg\b/i, "LG"],
];

/** "dell" / "DELL" -> "Dell". Brands we don't know are kept as written. */
export function canonicalBrand(value) {
  const text = clean(value);
  return KNOWN_BRANDS.find((b) => b.toLowerCase() === text.toLowerCase()) || text;
}

/** The brand named by a make or model text: "Inspiron LT" -> "Dell", "ThinkPad E14" -> "Lenovo". */
export function brandFromText(text) {
  const value = clean(text);
  const hit = BRAND_BY_LINE.find(([pattern]) => pattern.test(value));
  return hit ? hit[1] : canonicalBrand(value.split(" ")[0]);
}

/* ───────────── Choices for the admin forms and the Excel dropdowns ───────────── */

// The only values these fields accept (also enforced by the product model)
export const FIXED_VALUES = Object.freeze({
  s_type: ["Touch", "Non-Touch"],
  keyboard: ["Backlit", "Normal"],
  adapter: ["Original", "Compatible"],
  fingerprint: ["Yes", "No"],
});

// Suggestions: other values are fine too
export const COMMON_VALUES = Object.freeze({
  brand: KNOWN_BRANDS,
  processor: [],
  RAM: ["4", "8", "12", "16", "24", "32", "64"],
  storage: ["128", "256", "512", "1024", "2048"],
  screenSize: ["11.6", "12.5", "13.3", "14", "15.6", "16", "17.3", "23.8", "27"],
  display: ["HD", "FHD", "FHD+", "WUXGA", "QHD", "QHD+", "2.2K", "2.8K OLED", "3K OLED", "UHD"],
  os: ["Windows 11 Home", "Windows 11 Pro", "Windows 10 Pro", "DOS", "macOS", "ChromeOS", "Ubuntu"],
  graphics: ["Intel UHD Graphics", "Intel Iris Xe", "Intel Arc Graphics", "AMD Radeon Graphics", "NVIDIA GeForce RTX 3050", "NVIDIA GeForce RTX 4050", "NVIDIA GeForce RTX 4060"],
  color: ["Black", "Silver", "Grey", "White", "Blue", "Gold"],
  warranty: ["6 Months", "1 Year", "2 Years", "3 Years"],
});

/* ───────────── RAM / storage / screen (used by the product model) ───────────── */

/** "16GB (1x16GB)", "16 GB", "2x8GB", 16 -> "16". Unreadable text is returned as is, for validation to reject. */
export function normalizeRam(value) {
  const text = clean(value);
  if (!text) return "";
  const sticks = text.match(/^(\d+)\s*[x×]\s*(\d+)\s*gb/i);
  if (sticks) return numberText(Number(sticks[1]) * Number(sticks[2]));
  const n = firstNumber(text);
  return Number.isFinite(n) ? numberText(n) : text;
}

/** "512GB SSD", "1TB", "512" -> GB: "512", "1024". */
export function normalizeStorage(value) {
  const text = clean(value).replace(/(\d)\s*GH\b/gi, "$1GB"); // "512GH" is a common typo
  if (!text) return "";
  const match = text.match(/(\d+(?:\.\d+)?)\s*(TB|GB)?/i);
  if (!match) return text;
  const gb = Number(match[1]) * (/^tb$/i.test(match[2] || "") ? 1024 : 1);
  return numberText(gb);
}

/** `15.6"`, "15.6 inch", "15.6" -> "15.6" */
export function normalizeScreenSize(value) {
  const text = clean(value);
  if (!text) return "";
  const n = firstNumber(text);
  return Number.isFinite(n) ? numberText(n) : text;
}

/** 512 -> "512GB", 1024 -> "1TB" */
export function storageLabel(gb) {
  const n = Number(gb);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n >= 1024 && n % 1024 === 0 ? `${n / 1024}TB` : `${n}GB`;
}

/* ───────────── Processor ───────────── */

const upper = (s) => s.toUpperCase();

// Supplier shorthand -> the processor's full name
const PROCESSOR_SHORTHAND = [
  // "i5 - 13th Gen 1334U" -> "Intel Core i5-1334U (13th Gen)"
  [/^i([3579])\s*-?\s*(\d{1,2}(?:st|nd|rd|th))\s*gen\s*-?\s*(\d{3,5}[a-z\d]*)$/i, (m) => `Intel Core i${m[1]}-${upper(m[3])} (${m[2].toLowerCase()} Gen)`],
  // "U7 - Ultra Gen 155H", "5 - Ultra Gen 225H" -> "Intel Core Ultra 7 155H"
  [/^u?([3579])\s*-\s*ultra\s*gen\s*-?\s*(\d{3}[a-z]*)$/i, (m) => `Intel Core Ultra ${m[1]} ${upper(m[2])}`],
  // "X7 - Ultra Gen 358H" -> "Intel Core Ultra X7 358H"
  [/^x([3579])\s*-\s*ultra\s*gen\s*-?\s*(\d{3}[a-z]*)$/i, (m) => `Intel Core Ultra X${m[1]} ${upper(m[2])}`],
  // "7 - Core Gen 240H" -> "Intel Core 7 240H"
  [/^([3579])\s*-\s*core\s*gen\s*-?\s*(\d{3}[a-z]*)$/i, (m) => `Intel Core ${m[1]} ${upper(m[2])}`],
  // "X Plus - SD Gen 64-100" -> "Qualcomm Snapdragon X Plus X1P-64-100"
  [/^x\s*(plus|elite)\s*-\s*sd\s*gen\s*-?\s*(\d{2}-\d{3})$/i, (m) => {
    const plus = /plus/i.test(m[1]);
    return `Qualcomm Snapdragon X ${plus ? "Plus" : "Elite"} X1${plus ? "P" : "E"}-${m[2]}`;
  }],
  // "R5-AI -340" -> "AMD Ryzen AI 5 340"
  [/^r(?:yzen)?\s*([3579])\s*-?\s*ai\s*-?\s*(\d{3}[a-z]*)$/i, (m) => `AMD Ryzen AI ${m[1]} ${upper(m[2])}`],
  // "R5 -8540U", "Ryzen 7 -260" -> "AMD Ryzen 5 8540U"
  [/^r(?:yzen)?\s*([3579])\s*-?\s*(\d{3,4}[a-z]*)$/i, (m) => `AMD Ryzen ${m[1]} ${upper(m[2])}`],
];

/** Expands supplier shorthand ("i5 - 13th Gen 1334U"); full names are kept as written. */
export function normalizeProcessor(value) {
  const text = clean(value);
  for (const [pattern, format] of PROCESSOR_SHORTHAND) {
    const match = text.match(pattern);
    if (match) return format(match);
  }
  return text;
}

/** A short processor name for product titles: "Intel Core i5-1334U (13th Gen)" -> "i5-1334U". */
export function shortProcessor(value) {
  return clean(value)
    .replace(/^intel\s+core\s+(?=i\d|ultra)/i, "")
    .replace(/^intel\s+(?=core\s+\d)/i, "")
    .replace(/^(amd|qualcomm)\s+/i, "")
    .replace(/\s*\(\d+(?:st|nd|rd|th)\s*gen\)$/i, "");
}

/* ───────────── Display / OS / graphics / warranty ───────────── */

/** `14"QHD+ Touch` -> { screenSize: "14", display: "QHD+", touch: true } */
export function parseDisplay(value) {
  const text = clean(value);
  const touch = /\btouch(?:screen)?\b/i.test(text);
  const match = text.match(/^(\d{1,2}(?:\.\d{1,2})?)\s*(?:"|”|''|inch(?:es)?\b|in\b)?\s*(.*)$/i);
  const rest = match ? match[2] : text;
  return {
    screenSize: match ? normalizeScreenSize(match[1]) : "",
    display: clean(rest.replace(/\btouch(?:screen)?\b/gi, "")),
    touch,
  };
}

/** "Win 11 SL" -> "Windows 11 Home", "Win 11 Pro" -> "Windows 11 Pro", "Dos" -> "DOS" */
export function normalizeOs(value) {
  const text = clean(value);
  const windows = text.match(/^win(?:dows)?\s*(\d{1,2})\b\s*(.*)$/i);
  if (windows) {
    const edition = windows[2].trim();
    const name = /^(sl|hsl|home(\s*sl)?|(home\s*)?single\s*language)$/i.test(edition)
      ? "Home"
      : /^pro(fessional)?$/i.test(edition)
        ? "Pro"
        : edition;
    return clean(`Windows ${windows[1]} ${name}`);
  }
  if (/^(free\s*)?dos$/i.test(text)) return "DOS";
  if (/^no\s*os$/i.test(text)) return "No OS";
  return text;
}

/** "Integrated" -> "Integrated Graphics", "Intel Iris XE" -> "Intel Iris Xe" */
export function normalizeGraphics(value) {
  const text = clean(value);
  if (/^integrated$/i.test(text)) return "Integrated Graphics";
  if (/^intel\s+uhd$/i.test(text)) return "Intel UHD Graphics";
  return text.replace(/\biris\s*xe\b/i, "Iris Xe");
}

/** "3 Yrs Wty" -> "3 Years", "6 months" -> "6 Months" */
export function normalizeWarranty(value) {
  const text = clean(value);
  const years = text.match(/(\d+)\s*(?:yrs?|years?)\b/i);
  if (years) return `${years[1]} Year${years[1] === "1" ? "" : "s"}`;
  const months = text.match(/(\d+)\s*(?:m|mo|mths?|months?)\b/i);
  if (months) return `${months[1]} Month${months[1] === "1" ? "" : "s"}`;
  return text;
}

/* ───────────── "Full Specification" text from lot sheets ───────────── */

// Which part of "CPU | RAM | SSD | Display | OS | Graphics | Warranty | Colour" is which.
// Checked in this order; the first leftover part is the colour.
const SPEC_PARTS = [
  ["storage", /\b(ssd|hdd|nvme|emmc)\b/i],
  ["ram", /^\d+\s*gb\b|^\d+\s*[x×]\s*\d+\s*gb\b/i],
  ["display", /^\d{1,2}(\.\d{1,2})?\s*("|”|''|inch|in\b|(fhd|hd|qhd|uhd|wuxga|wqxga|wxga|oled|ips|led|retina|touch|\d(\.\d)?k)\b)/i],
  ["os", /^(win(dows)?\b|win\s*\d|(free\s*)?dos$|no\s*os$|chrome\s*os|ubuntu|linux|mac\s*os)/i],
  ["warranty", /\b(wty|warranty)\b|^\d+\s*(yrs?|years?|months?|mths?)\b/i],
  ["processor", /\b(i[3579]|ultra|ryzen|r[3579]|snapdragon|sd|core|celeron|pentium|athlon|xeon|m[1-5])\b/i],
  ["graphics", /(nvidia|geforce|\brtx\b|\bgtx\b|radeon|graphics|\biris\b|\barc\b|adreno|integrated|\bgpu\b|\bmx\s?\d|\buhd\b)/i],
];

/**
 * "i5 - 13th Gen 1334U | 16GB (1x16GB) | 512GB SSD | 15.6"FHD | Win 11 SL | Intel Graphics | 3 Yrs Wty | Platinum Silver"
 * -> { processor, RAM, storage, screenSize, display, s_type, os, graphics, warranty, color, notes }
 */
export function parseFullSpecification(text) {
  const parts = String(text ?? "")
    .split("|")
    .map(clean)
    .filter(Boolean);

  const found = {};
  const leftover = [];
  for (const part of parts) {
    const rule = SPEC_PARTS.find(([key, pattern]) => !found[key] && pattern.test(part));
    if (rule) found[rule[0]] = part;
    else leftover.push(part);
  }

  // A graphics card sometimes ends up after the colour: "Pearl White 2 GB MX 570A"
  let color = leftover.shift() || "";
  let extraGraphics = "";
  const split = color.match(/^(.*?)\s+(\d+\s*GB\s+.+)$/i);
  if (split) [, color, extraGraphics] = split;

  const graphics = [normalizeGraphics(found.graphics), extraGraphics].filter(Boolean).join(" + ");
  const display = parseDisplay(found.display);

  return {
    processor: normalizeProcessor(found.processor),
    RAM: normalizeRam(found.ram),
    storage: normalizeStorage(found.storage),
    screenSize: display.screenSize,
    display: display.display,
    s_type: display.touch ? "Touch" : "Non-Touch",
    os: normalizeOs(found.os),
    graphics,
    warranty: normalizeWarranty(found.warranty),
    color: clean(color),
    notes: leftover,
  };
}
