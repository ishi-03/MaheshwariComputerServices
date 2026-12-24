import mongoose from "mongoose";
import {
  FIXED_VALUES,
  canonicalBrand,
  normalizeRam,
  normalizeScreenSize,
  normalizeStorage,
} from "../utils/productSpecs.js";

const { ObjectId } = mongoose.Schema;

const reviewSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 2000 },
    user: { type: ObjectId, required: true, ref: "User" },
  },
  { timestamps: true }
);

// RAM, storage and screen size are stored as numbers in text: "16" (GB), "1024" (GB), "15.6" (inch).
// The setters accept what people type or suppliers write ("16GB (2x8GB)", "1TB SSD", `15.6"FHD`).
const numberIn = (label, example) => ({
  validator: (value) => !value || /^\d+(\.\d+)?$/.test(value),
  message: (props) => `${label} "${props.value}" is not valid. Use a number, e.g. ${example}`,
});

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    images: { type: [String], required: true },
    price: { type: Number, required: true, default: 0, min: 0 }, // what the customer pays
    originalPrice: { type: Number, default: 0, min: 0 }, // MRP; 0 = not given
    onlinePrice: { type: Number, min: 0 }, // price on other websites, shown for comparison
    brand: { type: String, required: true, trim: true, set: canonicalBrand },
    model: { type: String, trim: true },
    description: { type: String, required: true },
    detailedDescription: { type: String, default: "" },
    processor: { type: String, required: true, trim: true },
    RAM: { type: String, required: true, set: normalizeRam, validate: numberIn("RAM", "16 (GB)") },
    storage: { type: String, required: true, set: normalizeStorage, validate: numberIn("Storage", "512 (GB) or 1TB") },
    screenSize: { type: String, set: normalizeScreenSize, validate: numberIn("Screen size", "15.6 (inch)") },
    display: { type: String, trim: true }, // panel / resolution, e.g. "FHD", "QHD+ OLED"
    s_type: { type: String, enum: FIXED_VALUES.s_type, default: "Non-Touch" },
    os: { type: String, trim: true },
    graphics: { type: String, trim: true },
    color: { type: String, trim: true },
    keyboard: { type: String, enum: FIXED_VALUES.keyboard },
    adapter: { type: String, enum: FIXED_VALUES.adapter },
    fingerprint: { type: String, enum: FIXED_VALUES.fingerprint },
    warranty: { type: String, trim: true },
    weight: { type: Number, min: 0 },
    dimensions: { type: Number, min: 0 },
    C_Type: { type: Number, default: 0, min: 0 },
    HDMI: { type: Number, default: 0, min: 0 },
    USB: { type: Number, default: 0, min: 0 },
    purchasePrice: { type: Number, min: 0 }, // admin only — never sent to public endpoints
    category: { type: ObjectId, ref: "Category", required: true },
    stock: { type: Number, required: true, default: 0, min: 0 },
    rating: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
    reviews: { type: [reviewSchema], default: [] },
    // Lot-sheet imports (admin only): the units' service tags, and the key that
    // matches the same configuration in later sheets
    serviceTags: { type: [String], default: undefined, select: false },
    importKey: { type: String, select: false },
  },
  { timestamps: true }
);

// Query patterns: newest first, shop filter by category, "top rated",
// case-insensitive exact name lookups and lot-sheet matching during Excel import.
productSchema.index({ createdAt: -1 });
productSchema.index({ category: 1 });
productSchema.index({ rating: -1 });
productSchema.index({ name: 1 }, { collation: { locale: "en", strength: 2 } });
productSchema.index({ importKey: 1 }, { sparse: true });
productSchema.index({ serviceTags: 1 }, { sparse: true });

// Fields sent to public product listings (cards, shop filters, home). Keeps payloads
// small: no cost price, no long descriptions, review ratings only.
export const PUBLIC_LIST_FIELDS =
  "name images price originalPrice onlinePrice brand model color description processor RAM storage screenSize display s_type os graphics warranty stock category createdAt rating numReviews reviews.rating";

const Product = mongoose.model("Product", productSchema);
export default Product;
