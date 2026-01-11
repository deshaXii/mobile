import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  useGetDepartmentDetailsQuery,
  useAssignMonitorMutation,
  useAddDepartmentTechnicianMutation,
  useRemoveDepartmentTechnicianMutation,
  useListUsersQuery,
  useListDepartmentsQuery
} from '../store/api';
import { Spinner } from '../components/ui/Spinner';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { Table, Th, Td } from '../components/ui/Table';

export default function DepartmentDetailsPage() {
  const { id } = useParams();
  const { data, isLoading } = useGetDepartmentDetailsQuery(id!);
  const { data: users } = useListUsersQuery();
  const { data: depts } = useListDepartmentsQuery();

  const [assignMonitor] = useAssignMonitorMutation();
  const [addTech] = useAddDepartmentTechnicianMutation();
  const [removeTech] = useRemoveDepartmentTechnicianMutation();

  const [monitorId, setMonitorId] = useState<string>('');
  const [pickUserId, setPickUserId] = useState<string>('');

  const dept = data?.department;
  const stats = data?.stats;
  const bestTech = useMemo(() => {
    const tid = data?.bestTechnicianId;
    if (!tid) return null;
    return (data?.technicians || []).find((t: any) => String(t._id) === String(tid));
  }, [data]);

  if (isLoading) return <div className="flex items-center gap-2"><Spinner /> تحميل...</div>;
  if (!dept) return <div className="text-slate-500">غير موجود</div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xl font-bold">تفاصيل القسم: {dept.name}</div>
          <div className="text-sm text-slate-500">إحصائيات عامة + إدارة الفنيين/المراقب</div>
        </div>
        <Link to="/departments"><Button variant="ghost">رجوع</Button></Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <Card title="إجمالي" value={stats?.total ?? 0} />
        <Card title="في الانتظار" value={stats?.waiting ?? 0} />
        <Card title="جاري العمل" value={stats?.inProgress ?? 0} />
        <Card title="تم التسليم" value={stats?.delivered ?? 0} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
        <div className="font-semibold">المراقب</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <Select value={monitorId || (dept.monitorUserId || '')} onChange={(e) => setMonitorId(e.target.value)}>
            <option value="">—</option>
            {(users || []).map((u: any) => <option key={u._id} value={String(u._id)}>{u.name}</option>)}
          </Select>
          <Button onClick={async () => {
            try {
              await assignMonitor({ id: dept._id, monitorUserId: monitorId || null }).unwrap();
              toast.success('تم تحديث المراقب');
            } catch (e: any) { toast.error(e?.data?.message || 'فشل'); }
          }}>حفظ المراقب</Button>
        </div>
        {bestTech && <div className="text-sm text-slate-600">أفضل فني (حسب عدد التسليمات): <span className="font-semibold">{bestTech.name}</span></div>}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
        <div className="font-semibold">إدارة الفنيين</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <Select value={pickUserId} onChange={(e) => setPickUserId(e.target.value)}>
            <option value="">اختر مستخدم</option>
            {(users || []).filter((u: any) => !u.departmentId || String(u.departmentId) !== String(dept._id)).map((u: any) => (
              <option key={u._id} value={String(u._id)}>{u.name} ({u.role})</option>
            ))}
          </Select>
          <Button onClick={async () => {
            try {
              if (!pickUserId) return toast.error('اختر مستخدم');
              await addTech({ id: dept._id, userId: pickUserId }).unwrap();
              toast.success('تمت الإضافة');
              setPickUserId('');
            } catch (e: any) { toast.error(e?.data?.message || 'فشل'); }
          }}>إضافة للقسم</Button>
        </div>

        <Table>
          <thead>
            <tr>
              <Th>الاسم</Th>
              <Th>الدور</Th>
              <Th>عمولة %</Th>
              <Th></Th>
            </tr>
          </thead>
          <tbody>
            {(data?.technicians || []).map((t: any) => (
              <tr key={t._id}>
                <Td>{t.name}</Td>
                <Td>{t.role}</Td>
                <Td>{t.commissionPct ?? '—'}</Td>
                <Td>
                  <div className="flex justify-end">
                    <Button variant="danger" onClick={async () => {
                      if (!confirm('إزالة من القسم؟')) return;
                      try { await removeTech({ id: dept._id, userId: t._id }).unwrap(); toast.success('تمت الإزالة'); }
                      catch (e: any) { toast.error(e?.data?.message || 'فشل'); }
                    }}>إزالة</Button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </div>
  );
}

function Card({ title, value }: { title: string; value: any }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="text-xs text-slate-500">{title}</div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  );
}
