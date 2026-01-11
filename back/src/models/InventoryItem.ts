import mongoose, { Schema, Types } from 'mongoose';

export interface IInventoryItem {
  name: string;
  sku?: string;
  supplierId?: Types.ObjectId | null;
  stock: number;
  minStock: number;
  unitCost: number;
  sellPrice?: number;
  isActive: boolean;
}

const InventoryItemSchema = new Schema<IInventoryItem>(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, default: '' },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
    stock: { type: Number, default: 0 },
    minStock: { type: Number, default: 0 },
    unitCost: { type: Number, default: 0 },
    sellPrice: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

InventoryItemSchema.index({ name: 1, supplierId: 1 });

export const InventoryItem = mongoose.model<IInventoryItem>('InventoryItem', InventoryItemSchema);
