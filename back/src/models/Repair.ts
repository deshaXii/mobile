import mongoose, { Schema, Types } from 'mongoose';
import { nanoid } from 'nanoid';
import { Counter } from './Counter';

export type RepairStatus =
  | 'في الانتظار'
  | 'جاري العمل'
  | 'بانتظار العميل'
  | 'مكتمل'
  | 'تم التسليم'
  | 'مرفوض'
  | 'مرتجع';

export type FlowStatus = 'waiting' | 'in_progress' | 'completed';

export interface IRepairFlowStep {
  departmentId: Types.ObjectId;
  technicianId?: Types.ObjectId | null;
  status: FlowStatus;
  notes?: string;
  price?: number;
  startedAt?: Date | null;
  completedAt?: Date | null;
}

export interface IPartUsage {
  inventoryItemId?: Types.ObjectId | null;
  supplierId?: Types.ObjectId | null;
  name: string;
  qty: number;
  unitCost: number;
  purchaseDate?: Date | null;
  paid: boolean;
  paidAt?: Date | null;
  paidBy?: Types.ObjectId | null;
}

export interface IAttachment {
  kind: 'link' | 'file';
  title?: string;
  url?: string;
  fileId?: Types.ObjectId;
  mime?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
}

export interface ICustomerUpdate {
  type: 'text' | 'image' | 'video' | 'audio';
  text?: string;
  fileUrl?: string;
  createdAt: Date;
  createdBy: Types.ObjectId;
  createdByRole: string;
  isPublic: boolean;
}

export interface IFeedback {
  rating: number;
  note?: string;
  createdAt: Date;
}

export interface ITechnicianRating {
  technicianId: Types.ObjectId;
  departmentId?: Types.ObjectId | null;
  quality: number; // 1-5
  speed: number; // 1-5
  note?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
}

export interface IRepair {
  repairNo: number;
  customerName: string;
  customerPhone: string;
  deviceType: string;
  deviceModel?: string;
  deviceColor?: string;
  issue: string;
  notes?: string;

  status: RepairStatus;

  // Assignment
  currentDepartmentId?: Types.ObjectId | null;
  assignedTechnicianId?: Types.ObjectId | null;
  recipientId?: Types.ObjectId | null;

  // Pricing
  estimatedPrice?: number;
  finalPrice?: number;
  commissionPct?: number;

  // Dates
  receivedAt: Date;
  deliveredAt?: Date | null;
  eta?: Date | null;
  startTime?: Date | null;
  endTime?: Date | null;
  deliveryDate?: Date | null;

  flows: IRepairFlowStep[];
  parts: IPartUsage[];
  attachments: IAttachment[];
  customerUpdates: ICustomerUpdate[];

  ratings: ITechnicianRating[];

  publicToken: string;
  publicTrackingEnabled: boolean;
  publicShowPrice: boolean;
  publicShowEta: boolean;
  publicViews: number;
  publicLastViewedAt?: Date | null;
  publicExpiresAt?: Date | null;
  publicPasscodeHash?: string;

  // Shop info snapshot (optional)
  shopName?: string;
  shopPhone?: string;
  shopWhatsapp?: string;
  shopAddress?: string;
  shopWorkingHours?: string;

  notesPublic?: string;
  returned: boolean;
  returnDate?: Date | null;
  rejectedDeviceLocation?: 'بالمحل' | 'مع العميل' | null;

  warrantyEnabled: boolean;
  warrantyEndAt?: Date | null;
  warrantyNotes?: string;

  feedback?: IFeedback | null;

  createdBy: Types.ObjectId;
  deletedAt?: Date | null;
}

const FlowStepSchema = new Schema<IRepairFlowStep>(
  {
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    technicianId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: ['waiting', 'in_progress', 'completed'], default: 'waiting' },
    notes: { type: String, default: '' },
    price: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null }
  },
  { _id: true }
);

const PartSchema = new Schema<IPartUsage>(
  {
    inventoryItemId: { type: Schema.Types.ObjectId, ref: 'InventoryItem', default: null },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
    name: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    purchaseDate: { type: Date, default: null },
    paid: { type: Boolean, default: false },
    paidAt: { type: Date, default: null },
    paidBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { _id: true }
);

const AttachmentSchema = new Schema<IAttachment>(
  {
    kind: { type: String, enum: ['link', 'file'], required: true },
    title: { type: String, default: '' },
    url: { type: String, default: '' },
    fileId: { type: Schema.Types.ObjectId, default: null },
    mime: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const CustomerUpdateSchema = new Schema<ICustomerUpdate>(
  {
    type: { type: String, enum: ['text', 'image', 'video', 'audio'], required: true },
    text: { type: String, default: '' },
    fileUrl: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdByRole: { type: String, default: '' },
    isPublic: { type: Boolean, default: true }
  },
  { _id: true }
);

const FeedbackSchema = new Schema<IFeedback>(
  {
    rating: { type: Number, min: 1, max: 5, required: true },
    note: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const TechnicianRatingSchema = new Schema<ITechnicianRating>(
  {
    technicianId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', default: null },
    quality: { type: Number, min: 1, max: 5, required: true },
    speed: { type: Number, min: 1, max: 5, required: true },
    note: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const RepairSchema = new Schema<IRepair>(
  {
    repairNo: { type: Number, required: true, unique: true, index: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    deviceType: { type: String, required: true, trim: true },
    deviceModel: { type: String, default: '' },
    deviceColor: { type: String, default: '' },
    issue: { type: String, required: true },
    notes: { type: String, default: '' },

    status: {
      type: String,
      enum: ['في الانتظار', 'جاري العمل', 'بانتظار العميل', 'مكتمل', 'تم التسليم', 'مرفوض', 'مرتجع'],
      default: 'في الانتظار',
      index: true
    },

    currentDepartmentId: { type: Schema.Types.ObjectId, ref: 'Department', default: null, index: true },
    assignedTechnicianId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },

    estimatedPrice: { type: Number, default: 0 },
    finalPrice: { type: Number, default: 0 },
    commissionPct: { type: Number, default: 0 },

    receivedAt: { type: Date, default: Date.now, index: true },
    deliveredAt: { type: Date, default: null },
    eta: { type: Date, default: null },
    startTime: { type: Date, default: null },
    endTime: { type: Date, default: null },
    deliveryDate: { type: Date, default: null },

    flows: { type: [FlowStepSchema], default: [] },
    parts: { type: [PartSchema], default: [] },
    attachments: { type: [AttachmentSchema], default: [] },
    customerUpdates: { type: [CustomerUpdateSchema], default: [] },
    ratings: { type: [TechnicianRatingSchema], default: [] },

    publicToken: { type: String, required: true, unique: true, index: true },
    publicTrackingEnabled: { type: Boolean, default: true },
    publicShowPrice: { type: Boolean, default: true },
    publicShowEta: { type: Boolean, default: true },
    publicViews: { type: Number, default: 0 },
    publicLastViewedAt: { type: Date, default: null },
    publicExpiresAt: { type: Date, default: null },
    publicPasscodeHash: { type: String, default: '' },

    shopName: { type: String, default: '' },
    shopPhone: { type: String, default: '' },
    shopWhatsapp: { type: String, default: '' },
    shopAddress: { type: String, default: '' },
    shopWorkingHours: { type: String, default: '' },

    notesPublic: { type: String, default: '' },
    returned: { type: Boolean, default: false },
    returnDate: { type: Date, default: null },
    rejectedDeviceLocation: { type: String, enum: ['بالمحل', 'مع العميل', null], default: null },

    warrantyEnabled: { type: Boolean, default: false },
    warrantyEndAt: { type: Date, default: null },
    warrantyNotes: { type: String, default: '' },

    feedback: { type: FeedbackSchema, default: null },

    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    deletedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

RepairSchema.index({ status: 1, currentDepartmentId: 1 });

RepairSchema.pre('validate', async function (next) {
  if (!this.publicToken) this.publicToken = nanoid(16);
  if (!this.repairNo) {
    const counter = await Counter.findOneAndUpdate(
      { key: 'repairNo' },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    this.repairNo = counter.seq;
  }
  next();
});

export const Repair = mongoose.model<IRepair>('Repair', RepairSchema);
