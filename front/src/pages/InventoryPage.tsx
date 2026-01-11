import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  useListInventoryQuery,
  useInventorySummaryQuery,
  useCreateInventoryItemMutation,
  useUpdateInventoryItemMutation,
  useDeleteInventoryItemMutation
} from '../store/api';
import { Table, Th, Td } from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { money } from '../lib/format';

export default function InventoryPage() {
  const { data: items } = useListInventoryQuery();
  const { data: summary } = useInventorySummaryQuery();
  const [createItem] = useCreateInventoryItemMutation();
  const [updateItem] = useUpdateInventoryItemMutation();
  const [deleteItem] = useDeleteInventoryItemMutation();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const startCreate = () => {
    setEditing({ name: '', sku: '', unitCost: 0, sellPrice: 0, stock: 0, minStock: 0, isActive: true });
    setOpen(true);
  };
  const startEdit = (it: any) => { setEditing({ ...it }); setOpen(true); };

  const save = async () => {
    try {
      if (!editing) return;
      if (editing._id) await updateItem({ id: editing._id, body: editing }).unwrap();
      else await createItem(editing).unwrap();
      toast.success('تم الحفظ');
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  const low = summary?.lowStock || [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xl font-bold">المخزون</div>
        <Button onClick={startCreate}>إضافة عنصر</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <Card title="إجمالي تكلفة المخزون" value={money(summary?.totalCost || 0)} />
        <Card title="إجمالي سعر البيع" value={money(summary?.totalSell || 0)} />
        <Card title="تنبيهات نقص" value={low.length} />
      </div>

      {low.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="font-semibold text-amber-900">تنبيه نقص مخزون</div>
          <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
            {low.map((x: any) => (
              <div key={x._id} className="rounded-xl border border-amber-200 bg-white p-3">
                <div className="font-semibold">{x.name}</div>
                <div className="text-sm text-amber-900">المتاح: {x.stock} — الحد الأدنى: {x.minStock}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Table>
        <thead>
          <tr>
            <Th>الاسم</Th>
            <Th>SKU</Th>
            <Th>تكلفة</Th>
            <Th>بيع</Th>
            <Th>متاح</Th>
            <Th>حد أدنى</Th>
            <Th></Th>
          </tr>
        </thead>
        <tbody>
          {(items || []).map((it: any) => (
            <tr key={it._id}>
              <Td>{it.name}</Td>
              <Td>{it.sku || '—'}</Td>
              <Td>{money(it.unitCost || 0)}</Td>
              <Td>{money(it.sellPrice || 0)}</Td>
              <Td>{it.stock}</Td>
              <Td>{it.minStock}</Td>
              <Td>
                <div className="flex flex-wrap gap-2 justify-end">
                  <Button variant="ghost" onClick={() => startEdit(it)}>تعديل</Button>
                  <Button variant="danger" onClick={async () => {
                    if (!confirm('حذف العنصر؟')) return;
                    try { await deleteItem(it._id).unwrap(); toast.success('تم الحذف'); }
                    catch (e: any) { toast.error(e?.data?.message || 'فشل'); }
                  }}>حذف</Button>
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Modal
        open={open}
        title={editing?._id ? 'تعديل عنصر' : 'إضافة عنصر'}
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
          <Input label="SKU" value={editing?.sku || ''} onChange={(e) => setEditing((x: any) => ({ ...x, sku: e.target.value }))} />
          <Input label="تكلفة الوحدة" type="number" value={editing?.unitCost ?? 0} onChange={(e) => setEditing((x: any) => ({ ...x, unitCost: Number(e.target.value) }))} />
          <Input label="سعر البيع" type="number" value={editing?.sellPrice ?? 0} onChange={(e) => setEditing((x: any) => ({ ...x, sellPrice: Number(e.target.value) }))} />
          <Input label="المتاح" type="number" value={editing?.stock ?? 0} onChange={(e) => setEditing((x: any) => ({ ...x, stock: Number(e.target.value) }))} />
          <Input label="حد أدنى" type="number" value={editing?.minStock ?? 0} onChange={(e) => setEditing((x: any) => ({ ...x, minStock: Number(e.target.value) }))} />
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
