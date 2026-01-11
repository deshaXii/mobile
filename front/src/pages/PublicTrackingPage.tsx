import { useParams } from 'react-router-dom';
import { usePublicRepairQuery, usePublicFeedbackMutation } from '../store/api';
import { Spinner } from '../components/ui/Spinner';
import { RepairStatusBadge } from '../components/Repair/RepairStatusBadge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useState } from 'react';
import toast from 'react-hot-toast';

export default function PublicTrackingPage() {
  const { token } = useParams();
  const { data, isLoading, error } = usePublicRepairQuery(token!);
  const [send] = usePublicFeedbackMutation();
  const [rating, setRating] = useState(5);
  const [note, setNote] = useState('');

  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><Spinner /></div>;
  if (error) return <div className="min-h-screen flex items-center justify-center text-red-600">تعذر تحميل المتابعة</div>;

  const submit = async () => {
    try {
      await send({ token: token!, body: { rating, note } }).unwrap();
      toast.success('شكراً لتقييمك');
      setNote('');
    } catch (e:any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4">
      <div className="mx-auto max-w-3xl space-y-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-lg font-bold">متابعة الصيانة</div>
          <div className="mt-2 flex items-center justify-between">
            <div>رقم: <span className="font-semibold">{data?.repairNo ?? '-'}</span></div>
            <RepairStatusBadge status={data?.status || '-'} />
          </div>
          <div className="mt-2 text-sm text-slate-600">العميل: {data?.customerName ?? '-'}</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="font-semibold mb-2">التحديثات</div>
          <pre className="text-xs overflow-auto">{JSON.stringify(data?.customerUpdates || [], null, 2)}</pre>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
          <div className="font-semibold">تقييم الخدمة</div>
          <div className="flex items-center gap-2">
            <select className="rounded-lg border border-slate-200 px-3 py-2 text-sm" value={rating} onChange={(e)=>setRating(Number(e.target.value))}>
              {[5,4,3,2,1].map(n=><option key={n} value={n}>{n}</option>)}
            </select>
            <Input label="ملاحظة" value={note} onChange={(e)=>setNote(e.target.value)} />
            <Button onClick={submit}>إرسال</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
