import { Badge } from '../ui/Badge';

const STATUS_MAP: Record<string, string> = {
  waiting: 'في الانتظار',
  in_progress: 'جاري العمل',
  waiting_customer: 'بانتظار العميل',
  completed: 'مكتمل',
  delivered: 'تم التسليم',
  rejected: 'مرفوض',
  returned: 'مرتجع'
};

function normalize(status: string) {
  return STATUS_MAP[status] ?? status;
}

export function RepairStatusBadge({ status }: { status: string }) {
  const s = normalize(status);

  const tone =
    s === 'تم التسليم' || s === 'مكتمل' ? 'green' :
    s === 'جاري العمل' ? 'blue' :
    s === 'في الانتظار' || s === 'بانتظار العميل' ? 'amber' :
    s === 'مرفوض' || s === 'مرتجع' ? 'red' :
    'slate';

  return <Badge tone={tone as any}>{s}</Badge>;
}
