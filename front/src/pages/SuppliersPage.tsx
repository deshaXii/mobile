import { useState } from 'react';
import toast from 'react-hot-toast';
import {
  useListSuppliersQuery,
  useSuppliersSummaryQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useDeleteSupplierMutation,
  useCreateTransactionMutation
} from '../store/api';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Table, Th, Td } from '../components/ui/Table';
import { money } from '../lib/format';

export default function SuppliersPage() {
  const { data: suppliers } = useListSuppliersQuery();
  const { data: summary } = useSuppliersSummaryQuery();

  const [createSupplier] = useCreateSupplierMutation();
  const [updateSupplier] = useUpdateSupplierMutation();
  const [deleteSupplier] = useDeleteSupplierMutation();
  const [createTx] = useCreateTransactionMutation();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const [payOpen, setPayOpen] = useState(false);
  const [paySupplierId, setPaySupplierId] = useState('');
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payNote, setPayNote] = useState('');

  const startCreate = () => { setEditing({ name: '', phone: '', notes: '' }); setOpen(true); };
  const startEdit = (s: any) => { setEditing({ ...s }); setOpen(true); };

  const save = async () => {
    try {
      if (!editing) return;
      if (editing._id) await updateSupplier({ id: editing._id, body: editing }).unwrap();
      else await createSupplier(editing).unwrap();
      toast.success('تم الحفظ');
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  const openPay = (sid: string) => {
    setPaySupplierId(sid);
    setPayAmount(0);
    setPayNote('');
    setPayOpen(true);
  };

  const pay = async () => {
    try {
      await createTx({
        type: 'out',
        amount: Number(payAmount || 0),
        date: new Date().toISOString(),
        category: 'supplier_payment',
        description: payNote || 'دفع مورد',
        supplierId: paySupplierId || null
      } as any).unwrap();
      toast.success('تم تسجيل الدفع');
      setPayOpen(false);
    } catch (e: any) { toast.error(e?.data?.message || 'فشل'); }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xl font-bold">الموردين</div>
        <Button onClick={startCreate}>إضافة مورد</Button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="font-semibold mb-2">حساب الموردين (إجمالي/مدفوع/رصيد)</div>
        <div className="overflow-auto">
          <table className="min-w-full text-sm">
            <thead className="text-slate-600">
              <tr className="border-b border-slate-100">
                <th className="py-2 text-right">المورد</th>
                <th className="py-2 text-right">إجمالي مشتريات</th>
                <th className="py-2 text-right">مدفوع</th>
                <th className="py-2 text-right">الرصيد</th>
                <th className="py-2 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {(summary || []).map((r: any, idx: number) => (
                <tr key={r.supplierId || idx} className="border-b border-slate-50">
                  <td className="py-2">{r.supplierName}</td>
                  <td className="py-2">{money(r.totalCost || 0)}</td>
                  <td className="py-2">{money(r.paid || 0)}</td>
                  <td className="py-2">
                    <span className={r.balance > 0 ? 'text-red-600 font-semibold' : 'text-green-700 font-semibold'}>
                      {money(r.balance || 0)}
                    </span>
                  </td>
                  <td className="py-2">
                    <div className="flex justify-end">
                      <Button variant="ghost" onClick={() => openPay(r.supplierId || '')}>دفع</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {(summary || []).length === 0 && (
                <tr><td className="py-3 text-slate-500" colSpan={5}>لا توجد بيانات</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-2 text-xs text-slate-500">الرصيد = إجمالي تكلفة قطع الغيار المرتبطة بالمورد - المدفوعات المسجلة في الحسابات.</div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="font-semibold mb-2">إدارة الموردين</div>
        <Table>
          <thead>
            <tr>
              <Th>الاسم</Th>
              <Th>الهاتف</Th>
              <Th>ملاحظات</Th>
              <Th></Th>
            </tr>
          </thead>
          <tbody>
            {(suppliers || []).map((s: any) => (
              <tr key={s._id}>
                <Td>{s.name}</Td>
                <Td>{s.phone || '—'}</Td>
                <Td>{s.notes || '—'}</Td>
                <Td>
                  <div className="flex flex-wrap gap-2 justify-end">
                    <Button variant="ghost" onClick={() => startEdit(s)}>تعديل</Button>
                    <Button variant="danger" onClick={async () => {
                      if (!confirm('حذف المورد؟')) return;
                      try { await deleteSupplier(s._id).unwrap(); toast.success('تم الحذف'); }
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
        title={editing?._id ? 'تعديل مورد' : 'إضافة مورد'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
            <Button onClick={save}>حفظ</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <Input label="الاسم" value={editing?.name || ''} onChange={(e) => setEditing((x: any) => ({ ...x, name: e.target.value }))} />
          <Input label="الهاتف" value={editing?.phone || ''} onChange={(e) => setEditing((x: any) => ({ ...x, phone: e.target.value }))} />
          <Input className="md:col-span-2" label="ملاحظات" value={editing?.notes || ''} onChange={(e) => setEditing((x: any) => ({ ...x, notes: e.target.value }))} />
        </div>
      </Modal>

      <Modal
        open={payOpen}
        title="تسجيل دفع لمورد"
        onClose={() => setPayOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPayOpen(false)}>إلغاء</Button>
            <Button onClick={pay}>تسجيل</Button>
          </>
        }
      >
        <div className="space-y-2">
          <Input label="المبلغ" type="number" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} />
          <Input label="ملاحظة" value={payNote} onChange={(e) => setPayNote(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}
