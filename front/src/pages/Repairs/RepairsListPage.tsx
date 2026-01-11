import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useListRepairsQuery, useListDepartmentsQuery, useListUsersQuery } from '../../store/api';
import { Spinner } from '../../components/ui/Spinner';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { RepairStatusBadge } from '../../components/Repair/RepairStatusBadge';
import { fmtDateTime } from '../../lib/format';

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function RepairsListPage() {
  const { data: depts } = useListDepartmentsQuery();
  const { data: users } = useListUsersQuery();

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [technicianId, setTechnicianId] = useState('');
  const [datePreset, setDatePreset] = useState<'today' | 'yesterday' | 'week' | 'month' | 'all'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const params = useMemo(() => {
    const p: any = {};
    if (q) p.q = q;
    if (status) p.status = status;
    if (departmentId) p.departmentId = departmentId;
    if (technicianId) p.technicianId = technicianId;
    if (datePreset) p.datePreset = datePreset;
    if (from) p.from = from;
    if (to) p.to = to;
    return p;
  }, [q, status, departmentId, technicianId, datePreset, from, to]);

  const { data, isLoading } = useListRepairsQuery(params);

  const techs = useMemo(() => {
    if (!users) return [];
    if (!departmentId) return users.filter((u: any) => u.role === 'technician' || u.role === 'monitor');
    return users.filter((u: any) => String(u.departmentId) === String(departmentId) && (u.role === 'technician' || u.role === 'monitor'));
  }, [users, departmentId]);

  const setPreset = (p: any) => {
    setDatePreset(p);
    setFrom('');
    setTo('');
    if (p === 'today') {
      const d = new Date();
      setFrom(iso(d));
      setTo(iso(d));
    }
    if (p === 'yesterday') {
      const d = new Date(); d.setDate(d.getDate() - 1);
      setFrom(iso(d)); setTo(iso(d));
    }
    if (p === 'week') {
      const end = new Date();
      const start = new Date(); start.setDate(start.getDate() - 7);
      setFrom(iso(start)); setTo(iso(end));
    }
    if (p === 'month') {
      const end = new Date();
      const start = new Date(end.getFullYear(), end.getMonth(), 1);
      setFrom(iso(start)); setTo(iso(end));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xl font-bold">الصيانات</div>
        <Link to="/repairs/new"><Button>إضافة صيانة</Button></Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button variant={datePreset === 'today' ? 'default' : 'ghost'} onClick={() => setPreset('today')}>اليوم</Button>
          <Button variant={datePreset === 'yesterday' ? 'default' : 'ghost'} onClick={() => setPreset('yesterday')}>أمس</Button>
          <Button variant={datePreset === 'week' ? 'default' : 'ghost'} onClick={() => setPreset('week')}>الأسبوع</Button>
          <Button variant={datePreset === 'month' ? 'default' : 'ghost'} onClick={() => setPreset('month')}>الشهر</Button>
          <Button variant={datePreset === 'all' ? 'default' : 'ghost'} onClick={() => { setDatePreset('all'); setFrom(''); setTo(''); }}>الكل</Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <Input placeholder="بحث: اسم/هاتف/جهاز" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">كل الحالات</option>
            <option value="في الانتظار">في الانتظار</option>
            <option value="جاري العمل">جاري العمل</option>
            <option value="بانتظار العميل">بانتظار العميل</option>
            <option value="مكتمل">مكتمل</option>
            <option value="تم التسليم">تم التسليم</option>
            <option value="مرفوض">مرفوض</option>
            <option value="مرتجع">مرتجع</option>
          </Select>
          <Select value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setTechnicianId(''); }}>
            <option value="">كل الأقسام</option>
            {(depts || []).map((d: any) => <option key={d._id} value={String(d._id)}>{d.name}</option>)}
          </Select>
          <Select value={technicianId} onChange={(e) => setTechnicianId(e.target.value)}>
            <option value="">كل الفنيين</option>
            {techs.map((t: any) => <option key={t._id} value={String(t._id)}>{t.name}</option>)}
          </Select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <Input label="من" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label="إلى" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        {isLoading && <div className="flex items-center gap-2"><Spinner /> تحميل...</div>}
        {!isLoading && (data || []).length === 0 && <div className="text-slate-500">لا توجد صيانات</div>}
        {!isLoading && (data || []).length > 0 && (
          <div className="overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="text-slate-600">
                <tr className="border-b border-slate-100">
                  <th className="py-2 text-right">رقم</th>
                  <th className="py-2 text-right">العميل</th>
                  <th className="py-2 text-right">الهاتف</th>
                  <th className="py-2 text-right">الجهاز</th>
                  <th className="py-2 text-right">الحالة</th>
                  <th className="py-2 text-right">آخر تحديث</th>
                </tr>
              </thead>
              <tbody>
                {(data || []).map((r: any) => (
                  <tr key={r._id} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-2">
                      <Link className="text-blue-600 underline" to={`/repairs/${r._id}`}>#{r.repairNo ?? '-'}</Link>
                    </td>
                    <td className="py-2">{r.customerName}</td>
                    <td className="py-2">{r.customerPhone}</td>
                    <td className="py-2">{r.deviceType}</td>
                    <td className="py-2"><RepairStatusBadge status={r.status} /></td>
                    <td className="py-2">{fmtDateTime(r.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
