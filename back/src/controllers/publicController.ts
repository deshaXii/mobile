import { Request, Response } from 'express';
import { z } from 'zod';
import { Repair } from '../models/Repair';
import { writeAudit } from '../services/audit';

export async function getPublicRepair(req: Request, res: Response) {
  const token = req.params.token;
  const repair = await Repair.findOne({ publicToken: token, deletedAt: null }).lean();
  if (!repair || !repair.publicTrackingEnabled) return res.status(404).json({ message: 'Not found' });

  // Increment views
  await Repair.updateOne(
    { _id: repair._id },
    { $inc: { publicViews: 1 }, $set: { publicLastViewedAt: new Date() } }
  );

  // Public response is limited
  res.json({
    repairNo: repair.repairNo,
    customerName: repair.customerName,
    deviceType: repair.deviceType,
    issue: repair.issue,
    status: repair.status,
    receivedAt: repair.receivedAt,
    deliveredAt: repair.deliveredAt,
    customerUpdates: (repair.customerUpdates || [])
      .filter((u: any) => u.isPublic)
      .map((u: any) => ({ type: u.type, text: u.text, fileUrl: u.fileUrl, createdAt: u.createdAt })),
    warrantyEnabled: repair.warrantyEnabled,
    warrantyEndAt: repair.warrantyEndAt,
    feedback: repair.feedback
  });
}

const FeedbackSchema = z.object({ rating: z.number().int().min(1).max(5), note: z.string().optional() });

export async function submitFeedback(req: Request, res: Response) {
  const token = req.params.token;
  const body = FeedbackSchema.parse(req.body);
  const repair = await Repair.findOne({ publicToken: token, deletedAt: null });
  if (!repair || !repair.publicTrackingEnabled) return res.status(404).json({ message: 'Not found' });

  const before = repair.toObject();
  repair.feedback = { rating: body.rating, note: body.note || '', createdAt: new Date() } as any;
  await repair.save();

  await writeAudit({ action: 'public.feedback', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json({ message: 'ok' });
}
