import { Navigate, Outlet } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { hasPerm } from '../lib/permissions';

export function PermissionRoute({ perm }: { perm: string }) {
  const perms = useAppSelector(s => s.auth.effectivePermissions);
  const ok = hasPerm(perms as any, perm);
  if (!ok) return <Navigate to="/" replace />;
  return <Outlet />;
}
