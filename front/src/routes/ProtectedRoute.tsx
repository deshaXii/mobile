import { Navigate, Outlet } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';

export function ProtectedRoute() {
  const token = useAppSelector(s => s.auth.token);
  if (!token) return <Navigate to="/login" replace />;
  return <Outlet />;
}
