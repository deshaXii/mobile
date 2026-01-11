import { AuditLog } from '../models/AuditLog';
import { AuthUser } from '../middleware/auth';

export async function writeAudit(params: {
  user?: AuthUser;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: any;
  after?: any;
  meta?: any;
  ip?: string;
  userAgent?: string;
}) {
  await AuditLog.create({
    actorId: params.user?._id || null,
    actorRole: params.user?.role || '',
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId || null,
    before: params.before ?? null,
    after: params.after ?? null,
    meta: params.meta ?? {},
    ip: params.ip || '',
    userAgent: params.userAgent || ''
  });
}
