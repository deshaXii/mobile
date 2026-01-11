import { NavLink } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import { hasPerm, PERMS } from '../../lib/permissions';

const linkBase = 'block rounded-lg px-3 py-2 text-sm hover:bg-slate-100';
const active = 'bg-slate-100 font-semibold';

export function Sidebar() {
  const perms = useAppSelector(s => s.auth.effectivePermissions);
  const user = useAppSelector(s => s.auth.user);

  const can = (p: string) => hasPerm(perms as any, p);

  return (
    <aside className="w-64 shrink-0 border-l border-slate-200 bg-white p-3">
      <div className="mb-3 rounded-xl bg-slate-900 px-3 py-3 text-white">
        <div className="text-sm opacity-90">مرحبًا</div>
        <div className="font-semibold">{user?.name}</div>
      </div>

      <nav className="space-y-1">
        {can(PERMS.DASHBOARD_READ) && <NavLink to="/" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>Dashboard</NavLink>}
        <NavLink to="/repairs" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>الصيانات</NavLink>
        {can(PERMS.CHANGE_REQUESTS_READ) && <NavLink to="/change-requests" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>طلبات الموافقة</NavLink>}
        {can(PERMS.USERS_READ) && <NavLink to="/users" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>المستخدمين</NavLink>}
        {can(PERMS.DEPTS_READ) && <NavLink to="/departments" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>الأقسام</NavLink>}
        {can(PERMS.INVENTORY_MANAGE) && <NavLink to="/inventory" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>المخزن</NavLink>}
        {can(PERMS.SUPPLIERS_MANAGE) && <NavLink to="/suppliers" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>الموردين</NavLink>}
        {can(PERMS.INVOICES_READ) && <NavLink to="/invoices" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>الفواتير</NavLink>}
        {can(PERMS.ACCOUNTS_READ) && <NavLink to="/accounts" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>الحسابات</NavLink>}
        {can(PERMS.SETTINGS_MANAGE) && <NavLink to="/settings" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>الإعدادات</NavLink>}
        {user?.role === 'admin' || user?.role === 'super_admin' ? <NavLink to="/audit" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>Audit Log</NavLink> : null}
        <NavLink to="/chat" className={({isActive}) => `${linkBase} ${isActive?active:''}`}>المحادثات</NavLink>
      </nav>
    </aside>
  );
}
