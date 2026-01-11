import mongoose, { Schema, Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import { Role, Permission } from '../utils/permissions';

export interface IUser {
  name: string;
  username: string; // unique login
  passwordHash: string;
  role: Role;
  departmentId?: Types.ObjectId | null;
  extraPermissions: Permission[];
  revokedPermissions: Permission[];
  isActive: boolean;
  createdBy?: Types.ObjectId | null;
}

export interface IUserMethods {
  comparePassword(password: string): Promise<boolean>;
}

export type UserDoc = mongoose.Document<unknown, {}, IUser> & IUser & IUserMethods;

const UserSchema = new Schema<IUser, mongoose.Model<IUser, {}, IUserMethods>, IUserMethods>(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, required: true, enum: ['super_admin', 'admin', 'monitor', 'data_entry', 'technician'] },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', default: null },
    extraPermissions: { type: [String], default: [] },
    revokedPermissions: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

UserSchema.methods.comparePassword = async function (password: string) {
  return bcrypt.compare(password, this.passwordHash);
};

export const User = mongoose.model<IUser, mongoose.Model<IUser, {}, IUserMethods>>('User', UserSchema);
