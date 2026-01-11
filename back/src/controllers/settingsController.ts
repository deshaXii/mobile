import { Request, Response } from 'express';
import { z } from 'zod';
import { Settings } from '../models/Settings';
import { writeAudit } from '../services/audit';

export async function getSettings(req: Request, res: Response) {
  const s = (await Settings.findOne().lean()) || null;
  res.json(s);
}

const SettingsSchema = z.object({
  defaultTechCommissionPct: z.number().min(0).max(100).optional(),
  phoneNumbers: z.array(z.string()).optional(),
  socialLinks: z.array(z.object({ platform: z.string().optional(), url: z.string().optional() })).optional(),
  receiptMessage: z.string().optional(),
  receiptFontSizePt: z.number().min(8).max(24).optional(),
  receiptPaperWidthMm: z.number().min(40).max(120).optional(),
  receiptMarginMm: z.number().min(0).max(20).optional(),
  shopName: z.string().optional(),
  shopPhone: z.string().optional(),
  shopWhatsapp: z.string().optional(),
  shopAddress: z.string().optional(),
  shopWorkingHours: z.string().optional(),
  publicTrackingEnabled: z.boolean().optional(),
  subscription: z.object({
    planName: z.string().optional(),
    startAt: z.string().datetime().optional(),
    endAt: z.string().datetime().optional(),
    cycle: z.enum(['yearly']).optional()
  }).optional()
});

export async function upsertSettings(req: Request, res: Response) {
  const u = req.user!;
  const body = SettingsSchema.parse(req.body);

  const existing = await Settings.findOne();
  const before = existing ? existing.toObject() : null;

  const payload: any = { ...body };
  if (payload.subscription) {
    if (payload.subscription.startAt) payload.subscription.startAt = new Date(payload.subscription.startAt);
    if (payload.subscription.endAt) payload.subscription.endAt = new Date(payload.subscription.endAt);
  }

  const s = await Settings.findOneAndUpdate({}, payload, { new: true, upsert: true });

  await writeAudit({ user: u, action: 'settings.upsert', entityType: 'settings', entityId: String(s._id), before, after: s.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}
