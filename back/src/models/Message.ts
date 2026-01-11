import mongoose, { Schema, Types } from 'mongoose';

export type ChatRoomType = 'dm' | 'repair';

export interface IMessage {
  roomType: ChatRoomType;
  repairId?: Types.ObjectId | null;
  fromUserId: Types.ObjectId;
  toUserId?: Types.ObjectId | null; // for dm
  message: string;
  createdAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    roomType: { type: String, enum: ['dm', 'repair'], required: true, index: true },
    repairId: { type: Schema.Types.ObjectId, ref: 'Repair', default: null, index: true },
    fromUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    toUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    message: { type: String, required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

MessageSchema.index({ roomType: 1, repairId: 1, createdAt: -1 });
MessageSchema.index({ roomType: 1, fromUserId: 1, toUserId: 1, createdAt: -1 });

export const Message = mongoose.model<IMessage>('Message', MessageSchema);
