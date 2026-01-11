import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  useAccountsSummaryQuery,
  useListTransactionsQuery,
  useCreateTransactionMutation,
  useDeleteTransactionMutation,
  useListUsersQuery,
  useListSuppliersQuery
} from '../store/api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Table, Th, Td } from '../components/ui/Table';
import { Modal } from '../components/ui/Modal';
import { money } from '../lib/format';

export default function AccountsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const params = useMemo(() => ({ from: from || undefined, to: to || undefined }), [from, to]);
  const { data: summary } = useAccountsSummaryQuery(params);
  const { data: txs } = useListTransactionsQuery(params);

  const { data: users } = useListUsersQuery();
  const { data: suppliers } = useListSuppliersQuery();

  const [createTx] = useCreateTransactionMutation();
  const [delTx] = useDeleteTransactionMutation();

  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'in' | 'out'>('out');
  const [amount, setAmount] = useState<number>(0);
  const [category, setCategory] = useState('advance');
  const [desc, setDesc] = useState('');
  const [technicianId, setTechnicianId] = useState('');
  const [supplierId, setSupplierId] = useState('');

  const techs = (users || []).filter((u: any) => u.role === 'technician' || u.role === 'monitor');

  const add = async () => {
    try {
      await createTx({
        type,
        amount: Number(amount || 0),
        date: new Date().toISOString(),
        category,
        description: desc || undefined,
        technicianId: category === 'advance' ? (technicianId || null) : null,
        supplierId: category === 'supplier_payment' ? (supplierId || null) : null
      } as any).unwrap();
      toast.success('تمت الإضافة');
      setOpen(false);
      setAmount(0);
      setDesc('');
      setTechnicianId('');
      setSupplierId('');
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xl font-bold">الحسابات</div>
        <Button onClick={() => setOpen(true)}>إضافة عملية</Button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <Input label="من" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label="إلى" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        <Card title="إجمالي الإيراد" value={money(summary?.revenue || 0)} />
        <Card title="تكلفة قطع الغيار" value={money(summary?.partsCost || 0)} />
        <Card title="ربح المحل (صافي)" value={money(summary?.shopProfit || 0)} />
        <Card title="مدفوعات الموردين" value={money(summary?.paidToSuppliers || 0)} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="font-semibold mb-2">أرباح الفنيين (بعد خصم السلف)</div>
        <div className="overflow-auto">
          <table className="min-w-full text-sm">
            <thead className="text-slate-600">
              <tr className="border-b border-slate-100">
                <th className="py-2 text-right">الفني</th>
                <th className="py-2 text-right">إجمالي (بعد قطع الغيار)</th>
                <th className="py-2 text-right">عمولة</th>
                <th className="py-2 text-right">سلف</th>
                <th className="py-2 text-right">صافي مستحق</th>
              </tr>
            </thead>
            <tbody>
              {(summary?.technicians || []).map((t: any) => (
                <tr key={t.techId} className="border-b border-slate-50">
                  <td className="py-2">{t.techName}</td>
                  <td className="py-2">{money(t.gross || 0)}</td>
                  <td className="py-2">{money(t.commission || 0)} <span className="text-xs text-slate-500">({t.pct}%)</span></td>
                  <td className="py-2">{money(t.advances || 0)}</td>
                  <td className="py-2">
                    <span className={t.netPayable >= 0 ? 'text-green-700 font-semibold' : 'text-red-600 font-semibold'}>
                      {money(t.netPayable || 0)}
                    </span>
                  </td>
                </tr>
              ))}
              {(summary?.technicians || []).length === 0 && <tr><td className="py-3 text-slate-500" colSpan={5}>لا يوجد</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="font-semibold mb-2">العمليات</div>
        <Table>
          <thead>
            <tr>
              <Th>التاريخ</Th>
              <Th>النوع</Th>
              <Th>التصنيف</Th>
              <Th>المبلغ</Th>
              <Th>ملاحظة</Th>
              <Th></Th>
            </tr>
          </thead>
          <tbody>
            {(txs || []).map((t: any) => (
              <tr key={t._id}>
                <Td>{t.date ? new Date(t.date).toLocaleString('ar-EG') : '—'}</Td>
                <Td>{t.type === 'in' ? 'دخل' : 'خرج'}</Td>
                <Td>{t.category || '—'}</Td>
                <Td>{money(t.amount || 0)}</Td>
                <Td>{t.description || '—'}</Td>
                <Td>
                  <div className="flex justify-end">
                    <Button variant="danger" onClick={async () => {
                      if (!confirm('حذف العملية؟')) return;
                      try { await delTx(t._id).unwrap(); toast.success('تم الحذف'); }
                      catch (e: any) { toast.error(e?.data?.message || 'فشل'); }
                    }}>حذف</Button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      <Modal
        open={open}
        title="إضافة عملية"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
            <Button onClick={add}>إضافة</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <Select label="النوع" value={type} onChange={(e) => setType(e.target.value as any)}>
            <option value="out">خرج</option>
            <option value="in">دخل</option>
          </Select>
          <Input label="المبلغ" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          <Select label="التصنيف" value={category} onChange={(e) => { setCategory(e.target.value); setTechnicianId(''); setSupplierId(''); }}>
            <option value="advance">سلفة فني</option>
            <option value="supplier_payment">دفع مورد</option>
            <option value="withdrawal">مسحوبات</option>
            <option value="income">دخل</option>
            <option value="expense">مصروف</option>
          </Select>
          <Input label="ملاحظة" value={desc} onChange={(e) => setDesc(e.target.value)} />

          {category === 'advance' && (
            <Select label="الفني" value={technicianId} onChange={(e) => setTechnicianId(e.target.value)}>
              <option value="">اختر فني</option>
              {techs.map((u: any) => <option key={u._id} value={String(u._id)}>{u.name}</option>)}
            </Select>
          )}
          {category === 'supplier_payment' && (
            <Select label="المورد" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">المحل</option>
              {(suppliers || []).map((s: any) => <option key={s._id} value={String(s._id)}>{s.name}</option>)}
            </Select>
          )}
        </div>
      </Modal>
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
