import { Request, Response } from 'express';
import { z } from 'zod';
import { Supplier } from '../models/Supplier';
import { writeAudit } from '../services/audit';

export async function listSuppliers(req: Request, res: Response) {
  const items = await Supplier.find().sort({ name: 1 }).lean();
  res.json(items);
}

const SupplierSchema = z.object({ name: z.string().min(1), phone: z.string().optional(), notes: z.string().optional() });
export async function createSupplier(req: Request, res: Response) {
  const u = req.user!;
  const body = SupplierSchema.parse(req.body);
  const created = await Supplier.create(body as any);
  await writeAudit({ user: u, action: 'suppliers.create', entityType: 'supplier', entityId: String(created._id), after: created.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json(created);
}

export async function updateSupplier(req: Request, res: Response) {
  const u = req.user!;
  const body = SupplierSchema.partial().parse(req.body);
  const sup = await Supplier.findById(req.params.id);
  if (!sup) return res.status(404).json({ message: 'Not found' });
  const before = sup.toObject();
  Object.assign(sup, body);
  await sup.save();
  await writeAudit({ user: u, action: 'suppliers.update', entityType: 'supplier', entityId: String(sup._id), before, after: sup.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

export async function deleteSupplier(req: Request, res: Response) {
  const u = req.user!;
  const sup = await Supplier.findById(req.params.id);
  if (!sup) return res.status(404).json({ message: 'Not found' });
  const before = sup.toObject();
  await sup.deleteOne();
  await writeAudit({ user: u, action: 'suppliers.delete', entityType: 'supplier', entityId: String(req.params.id), before, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

export async function summary(req: Request, res: Response) {
  // Compute supplier balances from parts (cost) vs payments transactions
  const { from, to } = req.query as any;
  const dtFrom = from ? new Date(from) : null;
  const dtTo = to ? new Date(to) : null;
  const match: any = { deletedAt: null };
  if (dtFrom || dtTo) {
    match.receivedAt = {};
    if (dtFrom) match.receivedAt.$gte = dtFrom;
    if (dtTo) match.receivedAt.$lte = dtTo;
  }
  const { Repair } = await import('../models/Repair');
  const repairs = await Repair.find(match).select('parts').lean();
  const partsBySupplier: Record<string, { supplierId: string | null, total: number, count: number }> = {};
  for (const r of repairs) {
    for (const p of (r.parts || []) as any[]) {
      const sid = p.supplierId ? String(p.supplierId) : 'null';
      if (!partsBySupplier[sid]) partsBySupplier[sid] = { supplierId: p.supplierId ? String(p.supplierId) : null, total: 0, count: 0 };
      partsBySupplier[sid].total += (p.unitCost || 0) * (p.qty || 0);
      partsBySupplier[sid].count += (p.qty || 0);
    }
  }
  const suppliers = await Supplier.find().lean();
  // payments
  const { Transaction } = await import('../models/Transaction');
  const txMatch: any = { category: 'supplier_payment' };
  if (dtFrom || dtTo) {
    txMatch.date = {};
    if (dtFrom) txMatch.date.$gte = dtFrom;
    if (dtTo) txMatch.date.$lte = dtTo;
  }
  const payments = await Transaction.find(txMatch).select('amount supplierId type').lean();
  const paidBySupplier: Record<string, number> = {};
  for (const t of payments as any[]) {
    const sid = t.supplierId ? String(t.supplierId) : 'null';
    const amt = t.amount || 0;
    // payments are out type
    paidBySupplier[sid] = (paidBySupplier[sid] || 0) + amt;
  }
  const rows = Object.values(partsBySupplier).map(s => {
    const name = s.supplierId ? (suppliers.find(x => String((x as any)._id) === s.supplierId)?.name || 'مورد') : 'المحل';
    const paid = paidBySupplier[s.supplierId ? s.supplierId : 'null'] || 0;
    const balance = s.total - paid;
    return { supplierId: s.supplierId, supplierName: name, totalCost: s.total, qty: s.count, paid, balance };
  }).sort((a,b)=>b.totalCost-a.totalCost);
  res.json(rows);
}
