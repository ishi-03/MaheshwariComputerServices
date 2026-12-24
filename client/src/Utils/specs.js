// Display helpers for product specifications. RAM and storage are stored as GB numbers in text
// ("16", "1024") and screen size in inches ("15.6"); see backend/utils/productSpecs.js.

/** "16" -> "16GB" */
export const formatRam = (gb) => (gb ? `${gb}GB` : "");

/** "512" -> "512GB", "1024" -> "1TB" */
export const formatStorage = (gb) => {
  const n = Number(gb);
  if (!Number.isFinite(n) || n <= 0) return gb ? String(gb) : "";
  return n >= 1024 && n % 1024 === 0 ? `${n / 1024}TB` : `${n}GB`;
};

/** "15.6" -> 15.6" */
export const formatScreen = (inches) => (inches ? `${inches}"` : "");

/**
 * Product name without the configuration, which cards list separately:
 * "Dell Latitude 5320 (i5-1145G7, 16GB, 512GB SSD) – Black" -> "Dell Latitude 5320"
 */
export const shortName = (name) => {
  const text = String(name || "");
  const start = text.search(/\s\([^)]*\d\s?(?:GB|TB)\b/i);
  return start > 0 ? text.slice(0, start) : text;
};

/** "3 Years" -> "3 Years warranty" */
export const formatWarranty = (warranty) =>
  !warranty || /warranty/i.test(warranty) ? warranty || "" : `${warranty} warranty`;

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** Processor family for the shop filter: "Intel Core i5-1334U (13th Gen)" -> "Intel Core i5". */
export function processorFamily(processor) {
  const text = String(processor || "");
  if (!text.trim()) return "";
  let m;
  if ((m = text.match(/\bultra\s*(x?[3579])\b/i))) return `Intel Core Ultra ${m[1].toUpperCase()}`;
  if ((m = text.match(/\b(?:core\s*)?i([3579])\b/i))) return `Intel Core i${m[1]}`;
  if ((m = text.match(/\b(?:intel\s+)?core\s+([3579])\b/i))) return `Intel Core ${m[1]}`;
  if ((m = text.match(/\bryzen\s*ai\s*([3579])\b/i))) return `AMD Ryzen AI ${m[1]}`;
  if ((m = text.match(/\bryzen\s*([3579])\b/i))) return `AMD Ryzen ${m[1]}`;
  if ((m = text.match(/\bsnapdragon\s*x\s*(plus|elite)\b/i))) return `Snapdragon X ${capitalize(m[1])}`;
  if ((m = text.match(/\bcore\s*m([357])\b/i))) return `Intel Core m${m[1]}`;
  if ((m = text.match(/\b(?:apple\s*)?m([1-5])(?:\s+(pro|max|ultra))?\b/i))) return `Apple M${m[1]}${m[2] ? ` ${capitalize(m[2])}` : ""}`;
  if (/\bceleron\b/i.test(text)) return "Intel Celeron";
  if (/\bpentium\b/i.test(text)) return "Intel Pentium";
  return "Other";
}

/** Graphics card name, or "" for graphics built into the processor: "NVIDIA GeForce RTX 3050 6GB" -> "NVIDIA RTX 3050". */
export function graphicsCard(graphics) {
  const text = String(graphics || "");
  let m;
  if ((m = text.match(/\b(rtx|gtx)\s*(a?\d{3,4})(\s*ti)?\b/i))) return `NVIDIA ${m[1].toUpperCase()} ${m[2].toUpperCase()}${m[3] ? " Ti" : ""}`;
  if ((m = text.match(/\bmx\s*(\d{3}[a-z]?)\b/i))) return `NVIDIA MX${m[1].toUpperCase()}`;
  if ((m = text.match(/\bradeon\s+rx\s*(\d{3,4}[a-z]*)\b/i))) return `AMD Radeon RX ${m[1].toUpperCase()}`;
  return "";
}

/** Shop filter value for graphics: the card name, or "Integrated". */
export const graphicsGroup = (graphics) => (String(graphics || "").trim() ? graphicsCard(graphics) || "Integrated" : "");
