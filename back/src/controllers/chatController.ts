import { Request, Response } from 'express';
import { z } from 'zod';
import { Message } from '../models/Message';
import { Repair } from '../models/Repair';
import { canViewRepair, isSuperOrAdmin } from '../services/repairAccess';
import { writeAudit } from '../services/audit';

const SendSchema = z.object({ message: z.string().min(1) });

export async function listDm(req: Request, res: Response) {
  const u = req.user!;
  const otherId = req.params.userId;
  if (!isSuperOrAdmin(u) && otherId !== u._id) {
    // DM only with self (you can still DM others; but listing should be allowed if you are participant). We'll enforce by query.
  }
  const items = await Message.find({
    roomType: 'dm',
    $or: [
      { fromUserId: u._id, toUserId: otherId },
      { fromUserId: otherId, toUserId: u._id }
    ]
  })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  res.json(items.reverse());
}

export async function sendDm(req: Request, res: Response) {
  const u = req.user!;
  const otherId = req.params.userId;
  const body = SendSchema.parse(req.body);
  const msg = await Message.create({ roomType: 'dm', fromUserId: u._id as any, toUserId: otherId as any, message: body.message, createdAt: new Date() } as any);
  await writeAudit({ user: u, action: 'chat.dm.send', entityType: 'message', entityId: String(msg._id), meta: { toUserId: otherId }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json(msg);
}

export async function listRepairChat(req: Request, res: Response) {
  const u = req.user!;
  const repair = await Repair.findById(req.params.repairId).lean();
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  if (!canViewRepair(u, repair)) return res.status(403).json({ message: 'Forbidden' });

  const items = await Message.find({ roomType: 'repair', repairId: req.params.repairId }).sort({ createdAt: -1 }).limit(200).lean();
  res.json(items.reverse());
}

export async function sendRepairChat(req: Request, res: Response) {
  const u = req.user!;
  const body = SendSchema.parse(req.body);
  const repair = await Repair.findById(req.params.repairId).lean();
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  if (!canViewRepair(u, repair)) return res.status(403).json({ message: 'Forbidden' });

  const msg = await Message.create({ roomType: 'repair', repairId: req.params.repairId as any, fromUserId: u._id as any, message: body.message, createdAt: new Date() } as any);
  await writeAudit({ user: u, action: 'chat.repair.send', entityType: 'message', entityId: String(msg._id), meta: { repairId: req.params.repairId }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json(msg);
}
