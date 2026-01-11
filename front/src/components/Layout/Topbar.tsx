import { Button } from '../ui/Button';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { clearAuth } from '../../store/authSlice';

export function Topbar() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);

  return (
    <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
      <div className="font-semibold text-slate-800">نظام إدارة الصيانة</div>
      <div className="flex items-center gap-3">
        <div className="text-sm text-slate-600">
          {user?.name} <span className="text-slate-400">({user?.role})</span>
        </div>
        <Button variant="ghost" onClick={() => dispatch(clearAuth())}>تسجيل خروج</Button>
      </div>
    </div>
  );
}
