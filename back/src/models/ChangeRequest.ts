import mongoose, { Schema, Types } from 'mongoose';

export type ChangeRequestType =
  | 'repair.edit'
  | 'repair.delete'
  | 'repair.transfer_department'
  | 'repair.reassign_technician'
  | 'repair.change_status'
  | 'repair.other';

export type ChangeRequestStatus = 'pending' | 'approved' | 'rejected';

export interface IChangeRequest {
  entityType: 'repair';
  entityId: Types.ObjectId;
  type: ChangeRequestType;
  reason?: string;
  payload: any; // validated at route level
  status: ChangeRequestStatus;
  requestedBy: Types.ObjectId;
  requestedAt: Date;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  reviewNote?: string;
}

const ChangeRequestSchema = new Schema<IChangeRequest>(
  {
    entityType: { type: String, enum: ['repair'], required: true },
    entityId: { type: Schema.Types.ObjectId, required: true, index: true },
    type: {
      type: String,
      enum: [
        'repair.edit',
        'repair.delete',
        'repair.transfer_department',
        'repair.reassign_technician',
        'repair.change_status',
        'repair.other'
      ],
      required: true,
      index: true
    },
    reason: { type: String, default: '' },
    payload: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    requestedAt: { type: Date, default: Date.now },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: '' }
  },
  { timestamps: true }
);

export const ChangeRequest = mongoose.model<IChangeRequest>('ChangeRequest', ChangeRequestSchema);
