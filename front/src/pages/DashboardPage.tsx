import { useDashboardQuery } from '../store/api';
import { Spinner } from '../components/ui/Spinner';
import { money } from '../lib/format';

export default function DashboardPage() {
  const { data, isLoading, error } = useDashboardQuery();

  if (isLoading) return <div className="flex items-center gap-2"><Spinner /> جاري التحميل...</div>;
  if (error) return <div className="text-red-600">تعذر تحميل الداشبورد</div>;

  return (
    <div className="space-y-4">
      <div className="text-xl font-bold">Dashboard</div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card title="متوسط مدة الصيانة" value={`${data?.avgDurationDays ?? '-'} يوم`} />
        <Card title="إجمالي الأرباح" value={money(data?.profitTotal)} />
        <Card title="إجمالي الإيراد" value={money(data?.revenueTotal)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Box title="إنتاجية الفنيين">
          <pre className="text-xs overflow-auto">{JSON.stringify(data?.technicians || [], null, 2)}</pre>
        </Box>
        <Box title="الأرباح حسب القسم">
          <pre className="text-xs overflow-auto">{JSON.stringify(data?.departments || [], null, 2)}</pre>
        </Box>
      </div>
    </div>
  );
}

function Card({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="text-sm text-slate-500">{title}</div>
      <div className="mt-2 text-2xl font-bold text-slate-900">{value}</div>
    </div>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="font-semibold mb-2">{title}</div>
      {children}
    </div>
  );
}
