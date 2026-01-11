import mongoose, { Schema } from 'mongoose';

export interface ISupplier {
  name: string;
  phone?: string;
  notes?: string;
  normalizedName: string;
}

const SupplierSchema = new Schema<ISupplier>(
  {
    name: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true, trim: true, lowercase: true, index: true },
    phone: { type: String, default: '' },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

SupplierSchema.pre('validate', function (next) {
  if (this.name) this.normalizedName = this.name.toLowerCase().trim();
  next();
});

export const Supplier = mongoose.model<ISupplier>('Supplier', SupplierSchema);
