import { Request, Response } from 'express';
import { z } from 'zod';
import { Repair } from '../models/Repair';
import { writeAudit } from '../services/audit';
import { canModifyTechFields, canSendCustomerUpdate, canViewRepair, isSuperOrAdmin } from '../services/repairAccess';
import { ChangeRequest } from '../models/ChangeRequest';
import { InventoryItem } from '../models/InventoryItem';
import { Settings } from '../models/Settings';
import { env } from '../config/env';
import mongoose from 'mongoose';
import { GridFSBucket } from 'mongodb';

const AR_STATUS = ['في الانتظار','جاري العمل','بانتظار العميل','مكتمل','تم التسليم','مرفوض','مرتجع'] as const;
const StatusEnum = z.enum(AR_STATUS);

const STATUS_MAP: Record<string, (typeof AR_STATUS)[number]> = {
  waiting: 'في الانتظار',
  in_progress: 'جاري العمل',
  waiting_customer: 'بانتظار العميل',
  completed: 'مكتمل',
  delivered: 'تم التسليم',
  rejected: 'مرفوض',
  returned: 'مرتجع'
};

function coerceStatus(v: unknown) {
  if (typeof v !== 'string') return v;
  return STATUS_MAP[v] ?? v;
}

const StatusField = z.preprocess(coerceStatus, StatusEnum);

function getUploadsBucket() {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database is not connected');
  return new GridFSBucket(db, { bucketName: 'uploads' });
}

async function uploadMulterFileToGridFs(file: Express.Multer.File, createdByUserId: string) {
  const bucket = getUploadsBucket();
  if (file.size > env.MAX_FILE_BYTES) {
    const err: any = new Error(`File too large. Max ${env.MAX_FILE_BYTES} bytes`);
    err.status = 400;
    throw err;
  }

  const uploadStream = bucket.openUploadStream(file.originalname || 'upload', {
    contentType: file.mimetype || 'application/octet-stream',
    metadata: {
      originalName: file.originalname || '',
      mime: file.mimetype || '',
      size: file.size || 0,
      createdAt: new Date(),
      createdBy: createdByUserId
    }
  });

  return await new Promise<string>((resolve, reject) => {
    uploadStream.on('error', reject);
    uploadStream.on('finish', () => resolve(String(uploadStream.id)));
    uploadStream.end(file.buffer);
  });
}

const CreateSchema = z.object({
  customerName: z.string().min(1),
  customerPhone: z.string().min(1),
  deviceType: z.string().min(1),
  deviceModel: z.string().optional(),
  deviceColor: z.string().optional(),
  issue: z.string().min(1),
  notes: z.string().optional(),
  currentDepartmentId: z.string().nullable().optional(),
  assignedTechnicianId: z.string().nullable().optional(),
  estimatedPrice: z.number().nonnegative().optional()
});

export async function listRepairs(req: Request, res: Response) {
  const u = req.user!;
  const { status, q, departmentId, technicianId, mine, datePreset, from, to } = req.query as any;
  const filter: any = { deletedAt: null };
  // Date filter (receivedAt)
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
  let dtFrom: Date | null = null;
  let dtTo: Date | null = null;
  if (from) dtFrom = new Date(from);
  if (to) dtTo = new Date(to);
  if (datePreset && datePreset !== 'all') {
    if (datePreset === 'today') { dtFrom = startOfDay(now); dtTo = addDays(dtFrom,1); }
    if (datePreset === 'yesterday') { dtTo = startOfDay(now); dtFrom = addDays(dtTo,-1); }
    if (datePreset === 'week') { dtFrom = addDays(startOfDay(now), -6); dtTo = addDays(startOfDay(now),1); }
    if (datePreset === 'month') { dtFrom = new Date(now.getFullYear(), now.getMonth(), 1); dtTo = new Date(now.getFullYear(), now.getMonth() + 1, 1); }
  }
  if (dtFrom || dtTo) {
    filter.receivedAt = {};
    if (dtFrom) filter.receivedAt.$gte = dtFrom;
    if (dtTo) filter.receivedAt.$lt = dtTo;
  }

  if (status) filter.status = status;
  if (departmentId) filter.currentDepartmentId = departmentId;
  if (technicianId) filter.assignedTechnicianId = technicianId;
  if (q) {
    filter.$or = [
      { customerName: { $regex: q, $options: 'i' } },
      { customerPhone: { $regex: q, $options: 'i' } },
      { deviceType: { $regex: q, $options: 'i' } },
      { issue: { $regex: q, $options: 'i' } },
      { repairNo: Number(q) || -1 }
    ];
  }

  // Apply ABAC scoping
  if (!isSuperOrAdmin(u)) {
    if (u.role === 'monitor' && u.departmentId) {
      filter.$or = [...(filter.$or || []), { currentDepartmentId: u.departmentId }, { 'flows.departmentId': u.departmentId }];
    } else if (u.role === 'data_entry') {
      filter.createdBy = u._id;
    } else if (u.role === 'technician') {
      filter.$or = [...(filter.$or || []), { assignedTechnicianId: u._id }, { 'flows.technicianId': u._id }];
    }
  }

  const repairs = await Repair.find(filter).sort({ createdAt: -1 }).limit(200).lean();
  res.json(repairs);
}

export async function getRepair(req: Request, res: Response) {
  const repair = await Repair.findById(req.params.id).lean();
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  if (!canViewRepair(req.user!, repair)) return res.status(403).json({ message: 'Forbidden' });
  res.json(repair);
}

export async function createRepair(req: Request, res: Response) {
  const u = req.user!;
  const body = CreateSchema.parse(req.body);

  // data_entry can create; technicians/monitors can create ONLY if they have explicit permission repairs.create (via overrides)
  const hasCreatePerm = (u.permissions as any)[0] === '*' || (u.permissions as any).includes('repairs.create');
  if (!hasCreatePerm) return res.status(403).json({ message: 'Forbidden' });

  const settings = await Settings.findOne().lean();

  const created = await Repair.create({
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    deviceType: body.deviceType,
    deviceModel: body.deviceModel || '',
    deviceColor: body.deviceColor || '',
    issue: body.issue,
    notes: body.notes || '',
    status: 'في الانتظار',
    currentDepartmentId: body.currentDepartmentId ?? null,
    assignedTechnicianId: body.assignedTechnicianId ?? null,
    recipientId: u._id,
    estimatedPrice: body.estimatedPrice ?? 0,
    commissionPct: settings?.defaultTechCommissionPct ?? 50,
    shopName: settings?.shopName ?? '',
    shopPhone: settings?.shopPhone ?? '',
    shopWhatsapp: settings?.shopWhatsapp ?? '',
    shopAddress: settings?.shopAddress ?? '',
    shopWorkingHours: settings?.shopWorkingHours ?? '',
    receivedAt: new Date(),
    createdBy: u._id,
    flows: body.currentDepartmentId ? [{ departmentId: body.currentDepartmentId as any, technicianId: body.assignedTechnicianId ?? null, status: 'waiting' }] : []
  } as any);

  await writeAudit({
    user: u,
    action: 'repairs.create',
    entityType: 'repair',
    entityId: String(created._id),
    after: created.toObject(),
    ip: req.ip,
    userAgent: req.get('user-agent') || ''
  });

  res.status(201).json(created);
}

const AdminUpdateSchema = z.object({
  customerName: z.string().min(1).optional(),
  customerPhone: z.string().min(1).optional(),
  deviceType: z.string().min(1).optional(),
  deviceModel: z.string().optional(),
  deviceColor: z.string().optional(),
  issue: z.string().min(1).optional(),
  notes: z.string().optional(),
  estimatedPrice: z.number().nonnegative().optional(),
  finalPrice: z.number().nonnegative().optional(),
  commissionPct: z.number().min(0).max(100).optional(),
  warrantyEnabled: z.boolean().optional(),
  warrantyEndAt: z.coerce.date().nullable().optional(),
  warrantyNotes: z.string().optional(),
  publicTrackingEnabled: z.boolean().optional()
});

export async function adminUpdateRepairCore(req: Request, res: Response) {
  const u = req.user!;
  if (!isSuperOrAdmin(u)) return res.status(403).json({ message: 'Admins only' });

  const body = AdminUpdateSchema.parse(req.body);
  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });

  const before = repair.toObject();
  Object.assign(repair, body);
  await repair.save();

  await writeAudit({ user: u, action: 'repairs.update.core', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

const TechUpdateSchema = z.object({
  notes: z.string().optional(),
  status: StatusField.optional()
});

export async function updateRepairTech(req: Request, res: Response) {
  const u = req.user!;
  const body = TechUpdateSchema.parse(req.body);
  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  if (!canModifyTechFields(u, repair)) return res.status(403).json({ message: 'Forbidden' });

  const before = repair.toObject();
  if (body.notes !== undefined) repair.notes = body.notes;
  if (body.status !== undefined) repair.status = body.status as any;
  await repair.save();

  await writeAudit({ user: u, action: 'repairs.update.tech', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

const StatusSchema = z.object({
  status: StatusField,
  rejectedDeviceLocation: z.enum(['بالمحل','مع العميل']).optional()
});
export async function changeStatus(req: Request, res: Response) {
  const u = req.user!;
  const body = StatusSchema.parse(req.body);
  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });

  // Admin direct. Monitor direct within department. Others -> change request.
  if (isSuperOrAdmin(u)) {
    const before = repair.toObject();
    repair.status = body.status as any;
    if (body.status === 'تم التسليم') repair.deliveredAt = new Date();
    if (body.status === 'مرفوض') repair.rejectedDeviceLocation = body.rejectedDeviceLocation ?? repair.rejectedDeviceLocation ?? null;
    if (body.status === 'مرفوض') repair.rejectedDeviceLocation = body.rejectedDeviceLocation ?? repair.rejectedDeviceLocation ?? null;
    await repair.save();
    await writeAudit({ user: u, action: 'repairs.change_status', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
    return res.json({ message: 'ok' });
  }

  if (u.role === 'monitor' && u.departmentId && repair.currentDepartmentId && String(repair.currentDepartmentId) === u.departmentId) {
    const before = repair.toObject();
    repair.status = body.status as any;
    if (body.status === 'تم التسليم') repair.deliveredAt = new Date();
    if (body.status === 'مرفوض') repair.rejectedDeviceLocation = body.rejectedDeviceLocation ?? repair.rejectedDeviceLocation ?? null;
    if (body.status === 'مرفوض') repair.rejectedDeviceLocation = body.rejectedDeviceLocation ?? repair.rejectedDeviceLocation ?? null;
    await repair.save();
    await writeAudit({ user: u, action: 'repairs.change_status', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
    return res.json({ message: 'ok' });
  }

  const cr = await ChangeRequest.create({
    entityType: 'repair',
    entityId: repair._id,
    type: 'repair.change_status',
    payload: { status: body.status },
    reason: 'Requested status change',
    requestedBy: u._id
  });

  await writeAudit({ user: u, action: 'change_requests.create', entityType: 'change_request', entityId: String(cr._id), meta: { type: cr.type, repairId: String(repair._id) }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  return res.status(202).json({ message: 'Change request created', changeRequestId: String(cr._id) });
}

const ChangeRequestCreateSchema = z.object({
  type: z.enum(['repair.edit','repair.delete','repair.transfer_department','repair.reassign_technician','repair.other']),
  reason: z.string().optional(),
  payload: z.any()
});

export async function createChangeRequestForRepair(req: Request, res: Response) {
  const u = req.user!;
  const body = ChangeRequestCreateSchema.parse(req.body);
  const repair = await Repair.findById(req.params.id).lean();
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  if (!canViewRepair(u, repair)) return res.status(403).json({ message: 'Forbidden' });

  // If admin: no need for CR, apply directly via other endpoints
  if (isSuperOrAdmin(u)) return res.status(400).json({ message: 'Admin does not need change requests' });

  // Data-entry can only request edit/delete for repairs they created
  if (u.role === 'data_entry' && String(repair.createdBy) !== u._id) {
    return res.status(403).json({ message: 'You can request changes only for repairs you created' });
  }

  // Monitor can only request for dept-scoped repairs
  if (u.role === 'monitor' && u.departmentId) {
    const ok = (repair.currentDepartmentId && String(repair.currentDepartmentId) === u.departmentId) || (repair.flows || []).some((s: any) => String(s.departmentId) === u.departmentId);
    if (!ok) return res.status(403).json({ message: 'Forbidden' });
  }

  // Technician can only request for assigned repairs
  if (u.role === 'technician' && String(repair.assignedTechnicianId) !== u._id) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const cr = await ChangeRequest.create({
    entityType: 'repair',
    entityId: repair._id,
    type: body.type,
    reason: body.reason || '',
    payload: body.payload,
    requestedBy: u._id
  });

  await writeAudit({ user: u, action: 'change_requests.create', entityType: 'change_request', entityId: String(cr._id), meta: { type: cr.type, repairId: String(repair._id) }, ip: req.ip, userAgent: req.get('user-agent') || '' });

  res.status(201).json({ _id: String(cr._id), status: cr.status });
}

const AddPartSchema = z.object({
  inventoryItemId: z.string().nullable().optional(),
  supplierId: z.string().nullable().optional(),
  name: z.string().min(1),
  qty: z.number().int().min(1),
  unitCost: z.number().nonnegative(),
  paid: z.boolean().optional().default(false),
  broughtByUserId: z.string().nullable().optional(),
  purchaseDate: z.coerce.date().nullable().optional()
});

export async function addPart(req: Request, res: Response) {
  const u = req.user!;
  const body = AddPartSchema.parse(req.body);
  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  if (!canModifyTechFields(u, repair)) return res.status(403).json({ message: 'Forbidden' });

  const before = repair.toObject();

  // Deduct inventory if linked
  if (body.inventoryItemId) {
    const item = await InventoryItem.findById(body.inventoryItemId);
    if (!item) return res.status(404).json({ message: 'Inventory item not found' });
    if (item.stock < body.qty) return res.status(400).json({ message: 'Not enough stock' });
    item.stock -= body.qty;
    await item.save();
  }

  repair.parts.push({
    inventoryItemId: body.inventoryItemId ?? null,
    supplierId: body.supplierId ?? null,
    name: body.name,
    qty: body.qty,
    unitCost: body.unitCost,
    purchaseDate: body.purchaseDate ?? null,
    paid: body.paid ?? false,
    paidAt: (body.paid ? new Date() : null) as any,
    paidBy: (body.paid ? u._id : null) as any,
    broughtBy: (body.broughtByUserId ? body.broughtByUserId : null) as any,
    addedAt: new Date() as any,
    addedBy: u._id as any
  } as any);

  await repair.save();

  await writeAudit({ user: u, action: 'repairs.parts.add', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), meta: { part: body }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json({ message: 'ok' });
}

const AttachLinkSchema = z.object({ title: z.string().optional(), url: z.string().url(), mime: z.string().optional() });
export async function addAttachmentLink(req: Request, res: Response) {
  const u = req.user!;
  const body = AttachLinkSchema.parse(req.body);
  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  if (!canModifyTechFields(u, repair)) return res.status(403).json({ message: 'Forbidden' });

  const before = repair.toObject();
  repair.attachments.push({ kind: 'link', title: body.title || '', url: body.url, mime: body.mime || '', createdBy: u._id as any, createdAt: new Date() } as any);
  await repair.save();
  await writeAudit({ user: u, action: 'repairs.attachments.add_link', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json({ message: 'ok' });
}

const AttachFileBodySchema = z.object({ title: z.string().optional(), fileId: z.string().min(1), mime: z.string().optional() });
export async function addAttachmentFile(req: Request, res: Response) {
  const u = req.user!;
  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  if (!canModifyTechFields(u, repair)) return res.status(403).json({ message: 'Forbidden' });

  const before = repair.toObject();

  let fileId = '';
  let title = 'ملف';
  let mime = 'application/octet-stream';

  const anyReq = req as any;
  if (anyReq.file) {
    // multipart/form-data (frontend default)
    const f = anyReq.file as Express.Multer.File;
    fileId = await uploadMulterFileToGridFs(f, u._id);
    title = String((anyReq.body && anyReq.body.title) || f.originalname || 'ملف');
    mime = String(f.mimetype || 'application/octet-stream');
  } else {
    // JSON body fallback (for legacy clients)
    const body = AttachFileBodySchema.parse(req.body);
    fileId = body.fileId;
    title = body.title || 'ملف';
    mime = body.mime || 'application/octet-stream';
  }

  repair.attachments.push({ kind: 'file', title, mime, fileId, createdAt: new Date(), createdBy: u._id } as any);
  await repair.save();

  await writeAudit({
    user: u,
    action: 'repairs.attachments.add_file',
    entityType: 'repair',
    entityId: String(repair._id),
    before,
    after: repair.toObject(),
    meta: { fileId, title, mime },
    ip: req.ip,
    userAgent: req.get('user-agent') || ''
  });

  res.status(201).json({ message: 'ok', fileId });
}

export async function markPartPaid(req: Request, res: Response) {
  const MarkPaidSchema = z.object({ paid: z.boolean().optional().default(true) });
  const u = req.user!;
  if (!isSuperOrAdmin(u)) return res.status(403).json({ message: 'Admins only' });

  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  // In TS typings, parts may be inferred as a plain array. Support both DocumentArray.id() and fallback search.
  const part = (repair.parts as any).id?.(req.params.partId) || (repair.parts as any[]).find((p) => String((p as any)._id) === String(req.params.partId));
  if (!part) return res.status(404).json({ message: 'Part not found' });

  const before = repair.toObject();
  const body = MarkPaidSchema.parse(req.body || {});
  part.paid = body.paid;
  (part as any).paidAt = body.paid ? new Date() : null;
  (part as any).paidBy = body.paid ? u._id : null;
  await repair.save();

  await writeAudit({ user: u, action: 'repairs.parts.mark_paid', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), meta: { partId: req.params.partId }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

const CustomerUpdateSchema = z.object({
  type: z.enum(['text', 'image', 'video', 'audio']).default('text'),
  text: z.string().optional(),
  fileUrl: z.string().optional(),
  isPublic: z.boolean().optional()
}).refine((v) => (v.text && v.text.trim().length) || (v.fileUrl && v.fileUrl.trim().length), {
  message: 'text أو fileUrl مطلوب'
});
export async function addCustomerUpdate(req: Request, res: Response) {
  const u = req.user!;
  const body = CustomerUpdateSchema.parse(req.body);
  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  if (!canSendCustomerUpdate(u, repair)) return res.status(403).json({ message: 'Forbidden' });

  const before = repair.toObject();
  repair.customerUpdates.push({
    type: body.type,
    text: body.text || '',
    fileUrl: body.fileUrl || '',
    isPublic: body.isPublic ?? true,
    createdAt: new Date(),
    createdBy: u._id as any,
    createdByRole: u.role
  } as any);
  await repair.save();

  await writeAudit({ user: u, action: 'repairs.customer_updates.add', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json({ message: 'ok' });
}

const RatingSchema = z.object({
  technicianId: z.string().min(1),
  quality: z.number().int().min(1).max(5),
  speed: z.number().int().min(1).max(5),
  note: z.string().optional()
});

export async function addTechnicianRating(req: Request, res: Response) {
  const u = req.user!;
  const body = RatingSchema.parse(req.body);
  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });

  // Only admin/super or monitor of this dept
  if (!isSuperOrAdmin(u)) {
    if (!(u.role === 'monitor' && u.departmentId && repair.currentDepartmentId && String(repair.currentDepartmentId) === u.departmentId)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const before = repair.toObject();
  repair.ratings.push({
    technicianId: body.technicianId as any,
    departmentId: repair.currentDepartmentId ?? null,
    quality: body.quality,
    speed: body.speed,
    note: body.note || '',
    createdBy: u._id as any,
    createdAt: new Date()
  } as any);

  await repair.save();
  await writeAudit({ user: u, action: 'repairs.ratings.add', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), meta: { technicianId: body.technicianId }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json({ message: 'ok' });
}

const AssignmentSchema = z.object({
  currentDepartmentId: z.string().nullable().optional(),
  assignedTechnicianId: z.string().nullable().optional()
});

export async function adminUpdateAssignment(req: Request, res: Response) {
  const u = req.user!;
  if (!isSuperOrAdmin(u)) return res.status(403).json({ message: 'Admins only' });
  const body = AssignmentSchema.parse(req.body);
  const repair = await Repair.findById(req.params.id);
  if (!repair || repair.deletedAt) return res.status(404).json({ message: 'Not found' });
  const before = repair.toObject();
  if (body.currentDepartmentId !== undefined) repair.currentDepartmentId = body.currentDepartmentId as any;
  if (body.assignedTechnicianId !== undefined) repair.assignedTechnicianId = body.assignedTechnicianId as any;
  await repair.save();
  await writeAudit({ user: u, action: 'repairs.assignment.update', entityType: 'repair', entityId: String(repair._id), before, after: repair.toObject(), meta: body, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}
