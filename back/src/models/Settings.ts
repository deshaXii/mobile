import mongoose, { Schema, Model } from 'mongoose';

export interface ISocialLink {
  platform?: string;
  url?: string;
}

export interface ISubscription {
  planName: string;
  startAt?: Date | null;
  endAt?: Date | null;
  cycle: 'yearly';
}

export interface ISettings {
  defaultTechCommissionPct: number;

  phoneNumbers: string[];
  socialLinks: ISocialLink[];

  receiptMessage: string;
  receiptFontSizePt: number;
  receiptPaperWidthMm: number;
  receiptMarginMm: number;

  // Shop info
  shopName: string;
  shopPhone: string;
  shopWhatsapp: string;
  shopAddress: string;
  shopWorkingHours: string;

  publicTrackingEnabled: boolean;

  subscription: ISubscription;
}

const SocialLinkSchema = new Schema<ISocialLink>(
  {
    platform: { type: String, trim: true, default: '' },
    url: { type: String, trim: true, default: '' }
  },
  { _id: false }
);

const SubscriptionSchema = new Schema<ISubscription>(
  {
    planName: { type: String, trim: true, default: 'Yearly' },
    startAt: { type: Date, default: null },
    endAt: { type: Date, default: null },
    cycle: { type: String, enum: ['yearly'], default: 'yearly' }
  },
  { _id: false }
);

const SettingsSchema = new Schema<ISettings>(
  {
    defaultTechCommissionPct: { type: Number, min: 0, max: 100, default: 50 },

    phoneNumbers: { type: [String], default: [] },
    socialLinks: { type: [SocialLinkSchema], default: [] },

    receiptMessage: { type: String, default: '' },
    receiptFontSizePt: { type: Number, min: 8, max: 24, default: 12 },
    receiptPaperWidthMm: { type: Number, min: 40, max: 120, default: 80 },
    receiptMarginMm: { type: Number, min: 0, max: 20, default: 5 },

    shopName: { type: String, default: '' },
    shopPhone: { type: String, default: '' },
    shopWhatsapp: { type: String, default: '' },
    shopAddress: { type: String, default: '' },
    shopWorkingHours: { type: String, default: '' },

    publicTrackingEnabled: { type: Boolean, default: true },

    subscription: { type: SubscriptionSchema, default: () => ({}) }
  },
  { timestamps: true }
);

// Mongoose hot-reload friendly export with stable typing
export const Settings = (mongoose.models.Settings as Model<ISettings>) || mongoose.model<ISettings>('Settings', SettingsSchema);
