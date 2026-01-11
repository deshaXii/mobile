import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useGetSettingsQuery, useUpdateSettingsMutation } from '../store/api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export default function SettingsPage() {
  const { data } = useGetSettingsQuery();
  const [update] = useUpdateSettingsMutation();

  const [defaultTechCommissionPct, setDefaultTechCommissionPct] = useState<number>(0);
  const [warrantyMonthsDefault, setWarrantyMonthsDefault] = useState<number>(0);
  const [trackingBaseUrl, setTrackingBaseUrl] = useState<string>('');

  useEffect(() => {
    if (!data) return;
    setDefaultTechCommissionPct(Number((data as any).defaultTechCommissionPct || 0));
    setWarrantyMonthsDefault(Number((data as any).warrantyMonthsDefault || 0));
    setTrackingBaseUrl(String((data as any).trackingBaseUrl || ''));
  }, [data]);

  const save = async () => {
    try {
      await update({ defaultTechCommissionPct, warrantyMonthsDefault, trackingBaseUrl }).unwrap();
      toast.success('تم الحفظ');
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-xl font-bold">الإعدادات</div>
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
        <Input label="عمولة الفني الافتراضية (%)" type="number" value={defaultTechCommissionPct} onChange={(e) => setDefaultTechCommissionPct(Number(e.target.value))} />
        <Input label="مدة الضمان الافتراضية (شهور)" type="number" value={warrantyMonthsDefault} onChange={(e) => setWarrantyMonthsDefault(Number(e.target.value))} />
        <Input label="Tracking Base URL" value={trackingBaseUrl} onChange={(e) => setTrackingBaseUrl(e.target.value)} />
        <Button onClick={save}>حفظ</Button>
      </div>
      <div className="text-xs text-slate-500">يمكنك تحديد عمولة لكل فني من صفحة المستخدمين (commission%).</div>
    </div>
  );
}
