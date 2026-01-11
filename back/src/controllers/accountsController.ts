import { Request, Response } from 'express';
import { z } from 'zod';
import { Transaction } from '../models/Transaction';
import { Repair } from '../models/Repair';
import { User } from '../models/User';
import { Settings } from '../models/Settings';
import { writeAudit } from '../services/audit';

const RangeSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional()
});

export async function summary(req: Request, res: Response) {
  const q = RangeSchema.parse(req.query);
  const dtFrom = q.from ? new Date(q.from) : null;
  const dtTo = q.to ? new Date(q.to) : null;

  const settings = (await Settings.findOne().lean()) as any;
  const defaultPct = settings?.defaultTechCommissionPct ?? 0;

  const match: any = { status: 'تم التسليم', deletedAt: null };
  if (dtFrom || dtTo) {
    match.deliveredAt = {};
    if (dtFrom) match.deliveredAt.$gte = dtFrom;
    if (dtTo) match.deliveredAt.$lte = dtTo;
  }

  const delivered = await Repair.find(match).select('finalPrice commissionPct parts assignedTechnicianId').lean();

  const techIds = Array.from(new Set(delivered.map(r => (r as any).assignedTechnicianId ? String((r as any).assignedTechnicianId) : null).filter(Boolean)));
  const techUsers = techIds.length ? await User.find({ _id: { $in: techIds } }).select('name commissionPct').lean() : [];
  const techPct = (id: string) => {
    const u = techUsers.find(x => String((x as any)._id) === id) as any;
    return u?.commissionPct ?? defaultPct;
  };

  let revenue = 0;
  let partsCost = 0;
  const techProfit: Record<string, { techId: string, techName: string, pct: number, gross: number, commission: number }> = {};

  for (const r of delivered as any[]) {
    const finalPrice = Number(r.finalPrice || 0);
    let rParts = 0;
    for (const p of (r.parts || [])) rParts += Number(p.unitCost || 0) * Number(p.qty || 0);
    revenue += finalPrice;
    partsCost += rParts;

    const gross = finalPrice - rParts;
    const tid = r.assignedTechnicianId ? String(r.assignedTechnicianId) : null;
    if (tid) {
      const pct = (r.commissionPct && r.commissionPct > 0) ? r.commissionPct : techPct(tid);
      const comm = gross * (pct / 100);
      const tu = techUsers.find(x => String((x as any)._id) === tid) as any;
      if (!techProfit[tid]) techProfit[tid] = { techId: tid, techName: tu?.name || tid, pct, gross: 0, commission: 0 };
      techProfit[tid].gross += gross;
      techProfit[tid].commission += comm;
    }
  }

  const grossProfit = revenue - partsCost;
  const shopProfit = grossProfit - Object.values(techProfit).reduce((s, x) => s + x.commission, 0);

  // Advances for technicians
  const txMatch: any = {};
  if (dtFrom || dtTo) {
    txMatch.date = {};
    if (dtFrom) txMatch.date.$gte = dtFrom;
    if (dtTo) txMatch.date.$lte = dtTo;
  }
  const advances = await Transaction.find({ ...txMatch, category: 'advance' }).lean();
  const advByTech: Record<string, number> = {};
  for (const t of advances as any[]) {
    const tid = t.technicianId ? String(t.technicianId) : null;
    if (!tid) continue;
    advByTech[tid] = (advByTech[tid] || 0) + Number(t.amount || 0);
  }

  const techRows = Object.values(techProfit).map(x => ({
    ...x,
    advances: advByTech[x.techId] || 0,
    netPayable: x.commission - (advByTech[x.techId] || 0)
  }));

  // Supplier payments and liabilities
  const supplierPayments = await Transaction.find({ ...txMatch, category: 'supplier_payment' }).lean();
  const paidToSuppliers = supplierPayments.reduce((s, t: any) => s + Number(t.amount || 0), 0);

  res.json({
    revenue,
    partsCost,
    grossProfit,
    shopProfit,
    paidToSuppliers,
    technicians: techRows
  });
}

const TxSchema = z.object({
  type: z.enum(['in', 'out']),
  amount: z.number().positive(),
  date: z.coerce.date(),
  category: z.string().optional(),
  description: z.string().optional(),
  supplierId: z.string().nullable().optional(),
  technicianId: z.string().nullable().optional()
});

export async function listTransactions(req: Request, res: Response) {
  const q = RangeSchema.parse(req.query);
  const dtFrom = q.from ? new Date(q.from) : null;
  const dtTo = q.to ? new Date(q.to) : null;
  const filter: any = {};
  if (dtFrom || dtTo) {
    filter.date = {};
    if (dtFrom) filter.date.$gte = dtFrom;
    if (dtTo) filter.date.$lte = dtTo;
  }
  const items = await Transaction.find(filter).sort({ date: -1 }).limit(1000).lean();
  res.json(items);
}

export async function createTransaction(req: Request, res: Response) {
  const u = req.user!;
  const body = TxSchema.parse(req.body);
  const created = await Transaction.create({ ...body, createdBy: u._id } as any);
  await writeAudit({
    user: u,
    action: 'accounts.transactions.create',
    entityType: 'transaction',
    entityId: String((created as any)._id),
    before: null,
    after: created.toObject(),
    meta: { category: body.category, amount: body.amount },
    ip: req.ip,
    userAgent: req.get('user-agent') || ''
  });
  res.status(201).json(created);
}

export async function deleteTransaction(req: Request, res: Response) {
  const u = req.user!;
  const tx = await Transaction.findById(req.params.id);
  if (!tx) return res.status(404).json({ message: 'Not found' });
  const before = tx.toObject();
  await tx.deleteOne();
  await writeAudit({
    user: u,
    action: 'accounts.transactions.delete',
    entityType: 'transaction',
    entityId: String(req.params.id),
    before,
    after: null,
    meta: {},
    ip: req.ip,
    userAgent: req.get('user-agent') || ''
  });
  res.json({ message: 'ok' });
}
