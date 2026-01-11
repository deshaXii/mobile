import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env';
import { User } from '../models/User';
import { writeAudit } from '../services/audit';

const LoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1)
});

export async function login(req: Request, res: Response) {
  const body = LoginSchema.parse(req.body);
  const user = await User.findOne({ username: body.username.toLowerCase() });
  if (!user || !user.isActive) return res.status(401).json({ message: 'Invalid credentials' });
  const ok = await user.comparePassword(body.password);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

  // jsonwebtoken typings expect expiresIn to be a constrained string/number; env provides a generic string
  const token = jwt.sign({ sub: String(user._id) }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as any });

  await writeAudit({
    action: 'auth.login',
    entityType: 'user',
    entityId: String(user._id),
    meta: { username: user.username },
    ip: req.ip,
    userAgent: req.get('user-agent') || ''
  });

  return res.json({
    token,
    user: {
      _id: String(user._id),
      name: user.name,
      username: user.username,
      role: user.role,
      departmentId: user.departmentId ? String(user.departmentId) : null,
      extraPermissions: user.extraPermissions,
      revokedPermissions: user.revokedPermissions
    }
  });
}

const InitSchema = z.object({
  secret: z.string().min(1),
  name: z.string().min(1),
  username: z.string().min(3),
  password: z.string().min(6)
});

// One-time init endpoint (no data, no migration)
export async function initSuperAdmin(req: Request, res: Response) {
  const body = InitSchema.parse(req.body);
  if (body.secret !== env.INIT_SUPER_ADMIN_SECRET) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const exists = await User.findOne({ role: 'super_admin' }).lean();
  if (exists) return res.status(409).json({ message: 'Super admin already exists' });

  const passwordHash = await bcrypt.hash(body.password, 10);
  const created = await User.create({
    name: body.name,
    username: body.username.toLowerCase(),
    passwordHash,
    role: 'super_admin',
    extraPermissions: [],
    revokedPermissions: [],
    isActive: true,
    createdBy: null
  });

  await writeAudit({
    action: 'auth.init_super_admin',
    entityType: 'user',
    entityId: String(created._id),
    meta: { username: created.username },
    ip: req.ip,
    userAgent: req.get('user-agent') || ''
  });

  return res.status(201).json({
    _id: String(created._id),
    name: created.name,
    username: created.username,
    role: created.role
  });
}
