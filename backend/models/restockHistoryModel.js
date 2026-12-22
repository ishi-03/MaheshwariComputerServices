import mongoose from 'mongoose';

const restockHistorySchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  note: { type: String, trim: true, maxlength: 200 }, // e.g. "Excel import: lot.xlsx · Lot GH153"
});

restockHistorySchema.index({ date: -1 });
restockHistorySchema.index({ product: 1 });

export const RestockHistory = mongoose.model('RestockHistory', restockHistorySchema);
