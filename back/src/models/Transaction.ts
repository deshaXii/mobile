import mongoose, { Schema, Types } from 'mongoose';

export interface ITransaction {
  type: 'in' | 'out';
  amount: number;
  date: Date;
  category?: string;
  description?: string;
  createdBy: Types.ObjectId;
  supplierId?: Types.ObjectId | null;
  technicianId?: Types.ObjectId | null;
}

const TransactionSchema = new Schema<ITransaction>(
  {
    type: { type: String, enum: ['in', 'out'], required: true },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
    category: { type: String, default: '' },
    description: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
    technicianId: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

export const Transaction = mongoose.model<ITransaction>('Transaction', TransactionSchema);
