import { Request, Response } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { writeAudit } from '../services/audit';
import { Role, Permission } from '../utils/permissions';

const CreateUserSchema = z.object({
  name: z.string().min(1),
  username: z.string().min(3),
  password: z.string().min(6),
  role: z.enum(['super_admin', 'admin', 'monitor', 'data_entry', 'technician']),
  departmentId: z.string().nullish(),
  extraPermissions: z.array(z.string()).default([]),
  revokedPermissions: z.array(z.string()).default([]),
  isActive: z.boolean().default(true)
});

export async function listUsers(req: Request, res: Response) {
  const users = await User.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
  return res.json(users.map(u => ({ ...u, _id: String(u._id), departmentId: u.departmentId ? String(u.departmentId) : null })));
}

export async function createUser(req: Request, res: Response) {
  const body = CreateUserSchema.parse(req.body);
  const creator = req.user!;
  if (creator.role !== 'super_admin' && body.role === 'super_admin') {
    return res.status(403).json({ message: 'Only super admin can create another super admin' });
  }
  const passwordHash = await bcrypt.hash(body.password, 10);
  const created = await User.create({
    name: body.name,
    username: body.username.toLowerCase(),
    passwordHash,
    role: body.role as Role,
    departmentId: body.departmentId ?? null,
    extraPermissions: body.extraPermissions as Permission[],
    revokedPermissions: body.revokedPermissions as Permission[],
    isActive: body.isActive,
    createdBy: creator._id
  });

  await writeAudit({
    user: creator,
    action: 'users.create',
    entityType: 'user',
    entityId: String(created._id),
    after: { name: created.name, username: created.username, role: created.role, departmentId: created.departmentId },
    ip: req.ip,
    userAgent: req.get('user-agent') || ''
  });

  return res.status(201).json({
    _id: String(created._id),
    name: created.name,
    username: created.username,
    role: created.role,
    departmentId: created.departmentId ? String(created.departmentId) : null,
    isActive: created.isActive,
    extraPermissions: created.extraPermissions,
    revokedPermissions: created.revokedPermissions
  });
}

const UpdateUserSchema = z.object({
  name: z.string().min(1).optional(),
  password: z.string().min(6).optional(),
  role: z.enum(['super_admin', 'admin', 'monitor', 'data_entry', 'technician']).optional(),
  departmentId: z.string().nullable().optional(),
  extraPermissions: z.array(z.string()).optional(),
  revokedPermissions: z.array(z.string()).optional(),
  isActive: z.boolean().optional()
});

export async function updateUser(req: Request, res: Response) {
  const targetId = req.params.id;
  const body = UpdateUserSchema.parse(req.body);
  const actor = req.user!;

  const target = await User.findById(targetId);
  if (!target) return res.status(404).json({ message: 'Not found' });

  // Protect super admin
  if (target.role === 'super_admin' && actor.role !== 'super_admin') {
    return res.status(403).json({ message: 'Cannot modify super admin' });
  }

  const before = {
    name: target.name,
    username: target.username,
    role: target.role,
    departmentId: target.departmentId,
    extraPermissions: target.extraPermissions,
    revokedPermissions: target.revokedPermissions,
    isActive: target.isActive
  };

  if (body.role && body.role !== target.role) {
    if (actor.role !== 'super_admin' && body.role === 'super_admin') {
      return res.status(403).json({ message: 'Only super admin can assign super admin role' });
    }
    target.role = body.role as Role;
  }
  if (body.name) target.name = body.name;
  if (body.departmentId !== undefined) target.departmentId = body.departmentId ? (body.departmentId as any) : null;
  if (body.extraPermissions) target.extraPermissions = body.extraPermissions as Permission[];
  if (body.revokedPermissions) target.revokedPermissions = body.revokedPermissions as Permission[];
  if (body.isActive !== undefined) target.isActive = body.isActive;
  if (body.password) target.passwordHash = await bcrypt.hash(body.password, 10);

  await target.save();

  await writeAudit({
    user: actor,
    action: 'users.update',
    entityType: 'user',
    entityId: String(target._id),
    before,
    after: {
      name: target.name,
      username: target.username,
      role: target.role,
      departmentId: target.departmentId,
      extraPermissions: target.extraPermissions,
      revokedPermissions: target.revokedPermissions,
      isActive: target.isActive
    },
    ip: req.ip,
    userAgent: req.get('user-agent') || ''
  });

  return res.json({ message: 'ok' });
}

export async function deleteUser(req: Request, res: Response) {
  const targetId = req.params.id;
  const actor = req.user!;
  const target = await User.findById(targetId);
  if (!target) return res.status(404).json({ message: 'Not found' });

  if (target.role === 'super_admin' && actor.role !== 'super_admin') {
    return res.status(403).json({ message: 'Cannot delete super admin' });
  }

  const before = { name: target.name, username: target.username, role: target.role };
  await target.deleteOne();

  await writeAudit({
    user: actor,
    action: 'users.delete',
    entityType: 'user',
    entityId: String(targetId),
    before,
    ip: req.ip,
    userAgent: req.get('user-agent') || ''
  });

  return res.json({ message: 'ok' });
}
