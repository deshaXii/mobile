import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  useListDepartmentsQuery,
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
  useDeleteDepartmentMutation,
  useAssignMonitorMutation,
  useListUsersQuery
} from '../store/api';
import { Table, Th, Td } from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';

export default function DepartmentsPage() {
  const { data: depts } = useListDepartmentsQuery();
  const { data: users } = useListUsersQuery();

  const [createDept] = useCreateDepartmentMutation();
  const [updateDept] = useUpdateDepartmentMutation();
  const [deleteDept] = useDeleteDepartmentMutation();
  const [assignMonitor] = useAssignMonitorMutation();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const startCreate = () => { setEditing({ name: '', monitorUserId: null }); setOpen(true); };
  const startEdit = (d: any) => { setEditing({ ...d, monitorUserId: d.monitorUserId || null }); setOpen(true); };

  const save = async () => {
    try {
      if (!editing) return;
      if (editing._id) await updateDept({ id: editing._id, body: { name: editing.name } }).unwrap();
      else await createDept({ name: editing.name }).unwrap();
      toast.success('تم الحفظ');
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  const saveMonitor = async () => {
    try {
      if (!editing?._id) return;
      await assignMonitor({ id: editing._id, monitorUserId: editing.monitorUserId || null }).unwrap();
      toast.success('تم تحديث المراقب');
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xl font-bold">الأقسام</div>
        <Button onClick={startCreate}>إضافة قسم</Button>
      </div>

      <Table>
        <thead>
          <tr>
            <Th>القسم</Th>
            <Th>المراقب</Th>
            <Th></Th>
          </tr>
        </thead>
        <tbody>
          {(depts || []).map((d: any) => (
            <tr key={d._id}>
              <Td>{d.name}</Td>
              <Td>{(users || []).find((u: any) => String(u._id) === String(d.monitorUserId))?.name || '—'}</Td>
              <Td>
                <div className="flex flex-wrap gap-2 justify-end">
                  <Link to={`/departments/${d._id}`}><Button variant="ghost">تفاصيل</Button></Link>
                  <Button variant="ghost" onClick={() => startEdit(d)}>تعديل</Button>
                  <Button variant="danger" onClick={async () => {
                    if (!confirm('حذف القسم؟')) return;
                    try { await deleteDept(d._id).unwrap(); toast.success('تم الحذف'); }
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
        title={editing?._id ? 'تعديل قسم' : 'إضافة قسم'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
            <Button onClick={save}>حفظ الاسم</Button>
            {editing?._id && <Button variant="ghost" onClick={saveMonitor}>حفظ المراقب</Button>}
          </>
        }
      >
        <div className="space-y-2">
          <Input label="اسم القسم" value={editing?.name || ''} onChange={(e) => setEditing((x: any) => ({ ...x, name: e.target.value }))} />
          {editing?._id && (
            <Select label="المراقب" value={editing?.monitorUserId || ''} onChange={(e) => setEditing((x: any) => ({ ...x, monitorUserId: e.target.value || null }))}>
              <option value="">—</option>
              {(users || []).map((u: any) => <option key={u._id} value={String(u._id)}>{u.name}</option>)}
            </Select>
          )}
        </div>
      </Modal>
    </div>
  );
}
