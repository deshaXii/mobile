import mongoose, { Schema, Types } from 'mongoose';

export interface IDepartment {
  name: string;
  monitorUserId?: Types.ObjectId | null;
}

const DepartmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    monitorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

export const Department = mongoose.model<IDepartment>('Department', DepartmentSchema);
