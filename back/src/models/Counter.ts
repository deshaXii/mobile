import mongoose, { Schema } from 'mongoose';

export interface ICounter {
  key: string;
  seq: number;
}

const CounterSchema = new Schema<ICounter>(
  {
    key: { type: String, required: true, unique: true },
    seq: { type: Number, default: 0 }
  },
  { timestamps: true }
);

export const Counter = mongoose.model<ICounter>('Counter', CounterSchema);
