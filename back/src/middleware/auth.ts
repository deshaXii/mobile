import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models/User';
import { Permission, ROLE_BASE_PERMISSIONS } from '../utils/permissions';

export interface AuthUser {
  _id: string;
  role: string;
  name: string;
  username: string;
  departmentId?: string | null;
  permissions: Permission[] | ['*'];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function computePermissions(user: any): Permission[] | ['*'] {
  const base = ROLE_BASE_PERMISSIONS[user.role as any];
  if (base[0] === '*') return ['*'];
  const baseSet = new Set(base as Permission[]);
  for (const p of (user.extraPermissions || [])) baseSet.add(p);
  for (const p of (user.revokedPermissions || [])) baseSet.delete(p);
  return Array.from(baseSet);
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    const token = header.substring('Bearer '.length);
    const payload = jwt.verify(token, env.JWT_SECRET) as any;
    const user = await User.findById(payload.sub).lean();
    if (!user || !user.isActive) return res.status(401).json({ message: 'Unauthorized' });

    req.user = {
      _id: String(user._id),
      role: user.role,
      name: user.name,
      username: user.username,
      departmentId: user.departmentId ? String(user.departmentId) : null,
      permissions: computePermissions(user)
    };

    next();
  } catch (e) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
}

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction) => {
    const u = req.user;
    if (!u) return res.status(401).json({ message: 'Unauthorized' });
    if ((u.permissions as any)[0] === '*') return next();
    if (!(u.permissions as Permission[]).includes(permission)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    next();
  };
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const u = req.user;
  if (!u) return res.status(401).json({ message: 'Unauthorized' });
  if (u.role === 'admin' || u.role === 'super_admin') return next();
  return res.status(403).json({ message: 'Admins only' });
}
