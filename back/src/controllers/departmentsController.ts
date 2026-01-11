import { Request, Response } from 'express';
import { z } from 'zod';
import { Department } from '../models/Department';
import { User } from '../models/User';
import { writeAudit } from '../services/audit';

export async function listDepartments(req: Request, res: Response) {
  const depts = await Department.find().sort({ name: 1 }).lean();
  res.json(depts.map(d => ({ ...d, _id: String(d._id), monitorUserId: d.monitorUserId ? String(d.monitorUserId) : null })));
}

const CreateSchema = z.object({ name: z.string().min(1) });
export async function createDepartment(req: Request, res: Response) {
  const body = CreateSchema.parse(req.body);
  const created = await Department.create({ name: body.name });
  await writeAudit({ user: req.user, action: 'departments.create', entityType: 'department', entityId: String(created._id), after: { name: created.name }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.status(201).json({ _id: String(created._id), name: created.name });
}

const UpdateSchema = z.object({ name: z.string().min(1).optional() });
export async function updateDepartment(req: Request, res: Response) {
  const body = UpdateSchema.parse(req.body);
  const dept = await Department.findById(req.params.id);
  if (!dept) return res.status(404).json({ message: 'Not found' });
  const before = { name: dept.name, monitorUserId: dept.monitorUserId };
  if (body.name) dept.name = body.name;
  await dept.save();
  await writeAudit({ user: req.user, action: 'departments.update', entityType: 'department', entityId: String(dept._id), before, after: { name: dept.name, monitorUserId: dept.monitorUserId }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

export async function deleteDepartment(req: Request, res: Response) {
  const dept = await Department.findById(req.params.id);
  if (!dept) return res.status(404).json({ message: 'Not found' });
  const before = { name: dept.name };
  await dept.deleteOne();
  await writeAudit({ user: req.user, action: 'departments.delete', entityType: 'department', entityId: String(req.params.id), before, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

const AssignMonitorSchema = z.object({ userId: z.string().nullable().optional(), monitorUserId: z.string().nullable().optional() });
export async function assignMonitor(req: Request, res: Response) {
  const body = AssignMonitorSchema.parse(req.body);
  const dept = await Department.findById(req.params.id);
  if (!dept) return res.status(404).json({ message: 'Not found' });

  const uid = body.userId ?? body.monitorUserId;

  if (uid) {
    const user = await User.findById(uid);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.role = 'monitor';
    user.departmentId = dept._id;
    await user.save();
    dept.monitorUserId = user._id;
  } else {
    dept.monitorUserId = null;
  }

  const before = { monitorUserId: dept.monitorUserId };
  await dept.save();
  await writeAudit({ user: req.user, action: 'departments.assign_monitor', entityType: 'department', entityId: String(dept._id), before, after: { monitorUserId: dept.monitorUserId }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

export async function getDepartmentDetails(req: Request, res: Response) {
  const dept = await Department.findById(req.params.id).lean();
  if (!dept) return res.status(404).json({ message: 'Not found' });
  const technicians = await User.find({ departmentId: dept._id, role: { $in: ['technician','monitor','data_entry','admin','super_admin'] } })
    .select('name username role departmentId commissionPct isActive')
    .lean();
  const monitor = dept.monitorUserId ? await User.findById(dept.monitorUserId).select('name username').lean() : null;
  // Stats
  const { Repair } = await import('../models/Repair');
  const repairs = await Repair.find({ deletedAt: null, currentDepartmentId: dept._id }).select('status assignedTechnicianId deliveredAt').lean();
  const stats = { total: repairs.length, waiting: 0, inProgress: 0, waitingCustomer: 0, completed: 0, delivered: 0, rejected: 0, returned: 0 };
  const techDelivered: Record<string, number> = {};
  for (const r of repairs) {
    if (r.status === 'في الانتظار') stats.waiting++;
    else if (r.status === 'جاري العمل') stats.inProgress++;
    else if (r.status === 'بانتظار العميل') stats.waitingCustomer++;
    else if (r.status === 'مكتمل') stats.completed++;
    else if (r.status === 'تم التسليم') stats.delivered++;
    else if (r.status === 'مرفوض') stats.rejected++;
    else if (r.status === 'مرتجع') stats.returned++;
    if (r.status === 'تم التسليم' && r.assignedTechnicianId) {
      const k = String(r.assignedTechnicianId);
      techDelivered[k] = (techDelivered[k] || 0) + 1;
    }
  }
  let bestTechnicianId: string | null = null;
  let bestCount = -1;
  for (const [k,v] of Object.entries(techDelivered)) {
    if (v > bestCount) { bestCount = v; bestTechnicianId = k; }
  }
  res.json({
    department: { ...dept, _id: String(dept._id), monitorUserId: dept.monitorUserId ? String(dept.monitorUserId) : null },
    monitor: monitor ? { _id: String(monitor._id), name: monitor.name, username: (monitor as any).username } : null,
    technicians: technicians.map(t => ({ ...t, _id: String((t as any)._id), departmentId: (t as any).departmentId ? String((t as any).departmentId) : null })),
    stats,
    bestTechnicianId
  });
}

const TechSchema = z.object({ userId: z.string().min(1) });
export async function addTechnicianToDepartment(req: Request, res: Response) {
  const u = req.user!;
  const body = TechSchema.parse(req.body);
  const dept = await Department.findById(req.params.id);
  if (!dept) return res.status(404).json({ message: 'Not found' });
  const user = await User.findById(body.userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const before = { departmentId: user.departmentId, role: user.role };
  user.departmentId = dept._id;
  if (user.role === 'monitor') dept.monitorUserId = user._id;
  if (user.role !== 'technician' && user.role !== 'monitor') user.role = 'technician';
  await user.save();
  await dept.save();
  await writeAudit({ user: u, action: 'departments.add_technician', entityType: 'department', entityId: String(dept._id), before, after: { userId: String(user._id), departmentId: String(dept._id) }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}

export async function removeTechnicianFromDepartment(req: Request, res: Response) {
  const u = req.user!;
  const { userId } = req.params as any;
  const dept = await Department.findById(req.params.id);
  if (!dept) return res.status(404).json({ message: 'Not found' });
  const user = await User.findById(userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const before = { departmentId: user.departmentId, role: user.role };
  user.departmentId = null;
  if (user.role === 'technician') user.role = 'technician';
  if (dept.monitorUserId && String(dept.monitorUserId) === String(user._id)) dept.monitorUserId = null;
  await user.save();
  await dept.save();
  await writeAudit({ user: u, action: 'departments.remove_technician', entityType: 'department', entityId: String(dept._id), before, after: { userId: String(user._id), departmentId: null }, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}
