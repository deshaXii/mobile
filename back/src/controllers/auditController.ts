import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AuditLog } from '../models/AuditLog';
import { User } from '../models/User';
import { Repair } from '../models/Repair';
import { Department } from '../models/Department';
import { Supplier } from '../models/Supplier';
import { Transaction } from '../models/Transaction';

function escapeRegex(input: string) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listAudit(req: Request, res: Response) {
  const page = Math.max(1, Number((req.query as any).page || 1) || 1);
  const limitRaw = Number((req.query as any).limit || 50) || 50;
  const limit = Math.min(200, Math.max(1, limitRaw));
  const skip = (page - 1) * limit;

  const { actorId, action, entityType, entityId, q } = req.query as any;

  const filter: any = {};
  if (actorId) filter.actorId = actorId;
  if (action) filter.action = action;
  if (entityType) filter.entityType = entityType;
  if (entityId) filter.entityId = entityId;

  const text = String(q || '').trim();
  if (text) {
    const regex = new RegExp(escapeRegex(text), 'i');
    const or: any[] = [
      { action: regex },
      { actorRole: regex },
      { 'meta.username': regex },
      { 'meta.type': regex }
    ];

    if (mongoose.Types.ObjectId.isValid(text)) {
      const oid = new mongoose.Types.ObjectId(text);
      or.push({ actorId: oid }, { entityId: oid });
    }

    const isLikelyNumber = /^[0-9]{1,9}$/.test(text);

    const [users, repairs, depts, sups, txs] = await Promise.all([
      User.find({ $or: [{ name: regex }, { username: regex }] }).select('_id').limit(100).lean(),
      (async () => {
        if (isLikelyNumber) {
          const no = Number(text);
          return Repair.find({ repairNo: no, deletedAt: null }).select('_id').limit(50).lean();
        }
        return Repair.find({
          deletedAt: null,
          $or: [
            { customerName: regex },
            { customerPhone: regex },
            { deviceType: regex },
            { deviceModel: regex },
            { issue: regex }
          ]
        }).select('_id').limit(80).lean();
      })(),
      Department.find({ name: regex }).select('_id').limit(50).lean(),
      Supplier.find({ name: regex }).select('_id').limit(50).lean(),
      Transaction.find({ $or: [{ description: regex }, { category: regex }] }).select('_id').limit(50).lean()
    ]);

    const userIds = (users as any[]).map((u) => u._id);
    const repairIds = (repairs as any[]).map((r) => r._id);
    const deptIds = (depts as any[]).map((d) => d._id);
    const supIds = (sups as any[]).map((s) => s._id);
    const txIds = (txs as any[]).map((t) => t._id);

    if (userIds.length) or.push({ actorId: { $in: userIds } }, { entityType: 'user', entityId: { $in: userIds } });
    if (repairIds.length) or.push({ entityType: 'repair', entityId: { $in: repairIds } });
    if (deptIds.length) or.push({ entityType: 'department', entityId: { $in: deptIds } });
    if (supIds.length) or.push({ entityType: 'supplier', entityId: { $in: supIds } });
    if (txIds.length) or.push({ entityType: 'transaction', entityId: { $in: txIds } });

    filter.$or = or;
  }

  const [total, logs] = await Promise.all([
    AuditLog.countDocuments(filter),
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean()
  ]);

  const items = (logs as any[]).map((l) => {
    const id = String(l._id);
    const user = l.actorId ? String(l.actorId) : '';
    const entId = l.entityId ? String(l.entityId) : '';
    const entity = entId ? `${String(l.entityType || '')}:${entId}` : String(l.entityType || '');

    return {
      _id: id,
      time: l.createdAt,
      user,
      action: l.action,
      entity,
      // keep raw fields (useful for debugging)
      actorId: l.actorId,
      actorRole: l.actorRole,
      entityType: l.entityType,
      entityId: l.entityId,
      meta: l.meta,
      before: l.before,
      after: l.after,
      ip: l.ip,
      userAgent: l.userAgent,
      createdAt: l.createdAt
    };
  });

  res.json({
    page,
    limit,
    total,
    collection: 'auditlogs',
    items
  });
}

const ResolveSchema = z.object({
  userIds: z.array(z.string()).optional().default([]),
  repairIds: z.array(z.string()).optional().default([]),
  departmentIds: z.array(z.string()).optional().default([]),
  supplierIds: z.array(z.string()).optional().default([]),
  transactionIds: z.array(z.string()).optional().default([]),
});

export async function resolveAuditRefs(req: Request, res: Response) {
  const body = ResolveSchema.parse(req.body || {});

  const [users, repairs, departments, suppliers, transactions] = await Promise.all([
    body.userIds.length
      ? User.find({ _id: { $in: body.userIds } }).select('_id name username role departmentId').lean()
      : Promise.resolve([]),
    body.repairIds.length
      ? Repair.find({ _id: { $in: body.repairIds } })
          .select('_id repairNo customerName customerPhone deviceType status currentDepartmentId assignedTechnicianId receivedByUserId')
          .lean()
      : Promise.resolve([]),
    body.departmentIds.length
      ? Department.find({ _id: { $in: body.departmentIds } }).select('_id name monitorUserId technicianIds').lean()
      : Promise.resolve([]),
    body.supplierIds.length ? Supplier.find({ _id: { $in: body.supplierIds } }).select('_id name phone').lean() : Promise.resolve([]),
    body.transactionIds.length
      ? Transaction.find({ _id: { $in: body.transactionIds } }).select('_id type amount date category description createdBy').lean()
      : Promise.resolve([]),
  ]);

  const toMap = (arr: any[]) => Object.fromEntries(arr.map((x) => [String(x._id), x]));

  res.json({
    users: toMap(users as any[]),
    repairs: toMap(repairs as any[]),
    departments: toMap(departments as any[]),
    suppliers: toMap(suppliers as any[]),
    transactions: toMap(transactions as any[]),
  });
}
