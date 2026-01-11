import { useListChangeRequestsQuery, useReviewChangeRequestMutation } from '../store/api';
import { Table, Th, Td } from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { fmtDateTime } from '../lib/format';
import toast from 'react-hot-toast';

export default function ChangeRequestsPage() {
  const { data, isLoading } = useListChangeRequestsQuery();
  const [review] = useReviewChangeRequestMutation();

  const rows = data || [];

  const act = async (id: string, decision: 'approve'|'reject') => {
    try {
      await review({ id, body: { decision } }).unwrap();
      toast.success(decision === 'approve' ? 'تمت الموافقة' : 'تم الرفض');
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-xl font-bold">طلبات الموافقة</div>

      <Table>
        <thead>
          <tr>
            <Th>النوع</Th>
            <Th>الصيانة</Th>
            <Th>مقدم الطلب</Th>
            <Th>الحالة</Th>
            <Th>تاريخ</Th>
            <Th></Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r: any) => (
            <tr key={r._id}>
              <Td>{r.type}</Td>
              <Td>{r.repairId}</Td>
              <Td>{r.requestedBy?.name || r.requestedBy}</Td>
              <Td>{r.status}</Td>
              <Td>{fmtDateTime(r.createdAt)}</Td>
              <Td className="space-x-2">
                <Button className="ml-2" onClick={() => act(r._id, 'approve')}>موافقة</Button>
                <Button variant="danger" onClick={() => act(r._id, 'reject')}>رفض</Button>
              </Td>
            </tr>
          ))}
          {!isLoading && rows.length === 0 && <tr><Td colSpan={6} className="text-center text-slate-500">لا يوجد</Td></tr>}
        </tbody>
      </Table>

      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500">
        لو محتاج تفاصيل أكتر عن payload، افتح الطلب من الباك أو هنضيف Modal لاحقًا.
      </div>
    </div>
  );
}
