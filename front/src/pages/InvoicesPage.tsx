import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { usePartsInvoicesQuery, useListSuppliersQuery, useMarkPartPaidMutation } from '../store/api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { money } from '../lib/format';

export default function InvoicesPage() {
  const { data: raw } = usePartsInvoicesQuery(undefined);
  const { data: suppliers } = useListSuppliersQuery();
  const [markPaid] = useMarkPartPaidMutation();

  const [onlyUnpaid, setOnlyUnpaid] = useState(true);
  const [supplierFilter, setSupplierFilter] = useState('');

  const supplierName = (sid: any) => {
    if (!sid) return 'المحل';
    return (suppliers || []).find((s: any) => String(s._id) === String(sid))?.name || 'مورد';
  };

  const groups = useMemo(() => {
    const rows = (raw || []) as any[];
    // Each row is grouped by supplierId+paid; we re-group by supplierId
    const by: Record<string, any> = {};
    for (const r of rows) {
      const sid = r.supplierId || '';
      const key = String(sid || '');
      if (!by[key]) by[key] = { supplierId: sid || null, supplierName: supplierName(sid), paidItems: [], unpaidItems: [] };
      const items = r.items || [];
      if (r.paid) by[key].paidItems.push(...items);
      else by[key].unpaidItems.push(...items);
    }
    return Object.values(by)
      .filter((g: any) => !supplierFilter || String(g.supplierId || '') === supplierFilter)
      .map((g: any) => ({
        ...g,
        unpaidTotal: (g.unpaidItems || []).reduce((s: number, x: any) => s + (x.unitCost || 0) * (x.qty || 0), 0),
        paidTotal: (g.paidItems || []).reduce((s: number, x: any) => s + (x.unitCost || 0) * (x.qty || 0), 0)
      }))
      .sort((a: any, b: any) => (b.unpaidTotal + b.paidTotal) - (a.unpaidTotal + a.paidTotal));
  }, [raw, suppliers, supplierFilter]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xl font-bold">الفواتير</div>
        <div className="flex items-center gap-2">
          <label className="text-sm flex items-center gap-2">
            <input type="checkbox" checked={onlyUnpaid} onChange={(e) => setOnlyUnpaid(e.target.checked)} />
            عرض غير المدفوع فقط
          </label>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <select className="h-11 rounded-xl border border-slate-200 bg-white px-3" value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)}>
            <option value="">كل الموردين</option>
            <option value="">المحل</option>
            {(suppliers || []).map((s: any) => <option key={s._id} value={String(s._id)}>{s.name}</option>)}
          </select>
          <div className="text-sm text-slate-500 flex items-center">عرض grouped حسب المورد + إجماليات + مدفوع/غير مدفوع</div>
        </div>
      </div>

      {groups.map((g: any) => (
        <div key={String(g.supplierId || 'shop')} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold">{g.supplierName}</div>
            <div className="text-sm">
              <span className="text-slate-500">غير مدفوع:</span> <span className="font-semibold text-red-600">{money(g.unpaidTotal)}</span>
              <span className="mx-2 text-slate-300">|</span>
              <span className="text-slate-500">مدفوع:</span> <span className="font-semibold text-green-700">{money(g.paidTotal)}</span>
            </div>
          </div>

          {!onlyUnpaid && g.paidItems.length > 0 && (
            <ItemsTable
              title="مدفوع"
              items={g.paidItems}
              paid={true}
              onToggle={async (item: any) => {
                try { await markPaid({ id: item.repairId, partId: item.partId, paid: false }).unwrap(); toast.success('تم'); }
                catch (e: any) { toast.error(e?.data?.message || 'فشل'); }
              }}
            />
          )}

          {g.unpaidItems.length > 0 && (
            <ItemsTable
              title="غير مدفوع"
              items={g.unpaidItems}
              paid={false}
              onToggle={async (item: any) => {
                try { await markPaid({ id: item.repairId, partId: item.partId, paid: true }).unwrap(); toast.success('تم'); }
                catch (e: any) { toast.error(e?.data?.message || 'فشل'); }
              }}
            />
          )}

          {g.unpaidItems.length === 0 && onlyUnpaid && <div className="text-sm text-slate-500">لا يوجد غير مدفوع لهذا المورد</div>}
        </div>
      ))}
    </div>
  );
}

function ItemsTable({ title, items, paid, onToggle }: { title: string; items: any[]; paid: boolean; onToggle: (item: any) => void }) {
  return (
    <div className="overflow-auto">
      <div className="text-sm font-semibold mb-2">{title}</div>
      <table className="min-w-full text-sm">
        <thead className="text-slate-600">
          <tr className="border-b border-slate-100">
            <th className="py-2 text-right">صيانة</th>
            <th className="py-2 text-right">العميل</th>
            <th className="py-2 text-right">قطعة</th>
            <th className="py-2 text-right">كمية</th>
            <th className="py-2 text-right">تكلفة</th>
            <th className="py-2 text-right">إجمالي</th>
            <th className="py-2 text-right"></th>
          </tr>
        </thead>
        <tbody>
          {items.map((it: any, idx: number) => (
            <tr key={it.partId || idx} className="border-b border-slate-50">
              <td className="py-2">#{it.repairNo}</td>
              <td className="py-2">{it.customerName}</td>
              <td className="py-2">{it.partName}</td>
              <td className="py-2">{it.qty}</td>
              <td className="py-2">{money(it.unitCost || 0)}</td>
              <td className="py-2">{money((it.unitCost || 0) * (it.qty || 0))}</td>
              <td className="py-2">
                <div className="flex justify-end">
                  <Button variant="ghost" onClick={() => onToggle(it)}>{paid ? 'إلغاء الدفع' : 'تحديد مدفوع'}</Button>
                </div>
              </td>
            </tr>
          ))}
          {items.length === 0 && <tr><td className="py-3 text-slate-500" colSpan={7}>لا يوجد</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
