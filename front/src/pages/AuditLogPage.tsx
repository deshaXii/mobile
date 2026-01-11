import { useState } from 'react';
import { useListAuditReadableQuery } from '../store/api';
import { Spinner } from '../components/ui/Spinner';
import { Input } from '../components/ui/Input';

export default function AuditLogPage() {
  const { data, isLoading } = useListAuditReadableQuery();
  const [q, setQ] = useState('');

  const rows = (data || []).filter((r: any) => {
    const t = (q || '').trim().toLowerCase();
    if (!t) return true;
    return (
      (r.actionLabel || '').toLowerCase().includes(t) ||
      (r.userName || '').toLowerCase().includes(t) ||
      (r.entityName || '').toLowerCase().includes(t)
    );
  });

  return (
    <div className="space-y-3">
      <div className="text-xl font-bold">سجل العمليات (Audit Log)</div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <Input placeholder="بحث: فعل/مستخدم/عنصر" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        {isLoading && <div className="flex items-center gap-2"><Spinner /> تحميل...</div>}
        {!isLoading && (
          <div className="overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="text-slate-600">
                <tr className="border-b border-slate-100">
                  <th className="py-2 text-right">الوقت</th>
                  <th className="py-2 text-right">المستخدم</th>
                  <th className="py-2 text-right">الحركة</th>
                  <th className="py-2 text-right">الكيان</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r: any) => (
                  <tr key={r._id} className="border-b border-slate-50">
                    <td className="py-2">{r.time ? new Date(r.time).toLocaleString('ar-EG') : '—'}</td>
                    <td className="py-2">{r.userName}</td>
                    <td className="py-2">{r.actionLabel}</td>
                    <td className="py-2">{r.entityName}</td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td className="py-3 text-slate-500" colSpan={4}>لا يوجد</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
