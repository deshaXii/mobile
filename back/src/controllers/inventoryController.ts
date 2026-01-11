import { Request, Response } from 'express';
import { z } from 'zod';
import { InventoryItem } from '../models/InventoryItem';
import { writeAudit } from '../services/audit';

export async function listInventory(req: Request, res: Response) {
  const items = await InventoryItem.find({ isActive: true }).sort({ name: 1 }).lean();
  res.json(items);
}

export async function lowStock(req: Request, res: Response) {
  const items = await InventoryItem.find({ isActive: true, $expr: { $lte: ['$stock', '$minStock'] } }).sort({ stock: 1 }).lean();
  res.json(items);
}

const ItemSchema = z.object({
  name: z.string().min(1),
  sku: z.string().optional(),
  supplierId: z.string().nullish(),
  stock: z.number().int().nonnegative(),
  minStock: z.number().int().nonnegative(),
  unitCost: z.number().nonnegative(),
  sellPrice: z.number().nonnegative().optional(),
  isActive: z.boolean().optional()
});

export async function createInventoryItem(req: Request, res: Response) {
  const u = req.user!;
  const body = ItemSchema.parse(req.body);
  const created = await InventoryItem.create({
    name: body.name,
    sku: body.sku || '',
    supplierId: body.supplierId ?? null,
    stock: body.stock,
    minStock: body.minStock,
    unitCost: body.unitCost,
    sellPrice: body.sellPrice ?? 0,
    isActive: body.isActive ?? true
  } as any);
  await writeAudit({ user: u, action: 'inventory.create', entityType: 'inventory_item', entityId: String(created._id), after: created.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json(created);
}

export async function updateInventoryItem(req: Request, res: Response) {
  const u = req.user!;
  const body = ItemSchema.partial().parse(req.body);
  const item = await InventoryItem.findById(req.params.id);
  if (!item) return res.status(404).json({ message: 'Not found' });
  const before = item.toObject();
  Object.assign(item, body);
  await item.save();
  await writeAudit({ user: u, action: 'inventory.update', entityType: 'inventory_item', entityId: String(item._id), before, after: item.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

export async function deleteInventoryItem(req: Request, res: Response) {
  const u = req.user!;
  const item = await InventoryItem.findById(req.params.id);
  if (!item) return res.status(404).json({ message: 'Not found' });
  const before = item.toObject();
  item.isActive = false;
  await item.save();
  await writeAudit({ user: u, action: 'inventory.deactivate', entityType: 'inventory_item', entityId: String(item._id), before, after: item.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

export async function summary(req: Request, res: Response) {
  const items = await InventoryItem.find({ isActive: true }).lean();
  let totalCost = 0;
  let totalSell = 0;
  for (const it of items) {
    totalCost += (it.unitCost || 0) * (it.stock || 0);
    totalSell += (it.sellPrice || 0) * (it.stock || 0);
  }
  const low = await InventoryItem.find({ isActive: true, $expr: { $lte: ['$stock', '$minStock'] } }).sort({ stock: 1 }).lean();
  res.json({ totalCost, totalSell, lowStock: low });
}
