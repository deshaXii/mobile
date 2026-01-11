import { useState } from 'react';
import toast from 'react-hot-toast';
import { useListUsersQuery, useCreateUserMutation, useUpdateUserMutation, useDeleteUserMutation, useListDepartmentsQuery } from '../store/api';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Table, Th, Td } from '../components/ui/Table';

export default function UsersPage() {
  const { data: users } = useListUsersQuery();
  const { data: depts } = useListDepartmentsQuery();

  const [createUser] = useCreateUserMutation();
  const [updateUser] = useUpdateUserMutation();
  const [deleteUser] = useDeleteUserMutation();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const startCreate = () => {
    setEditing({ name: '', username: '', password: '', role: 'technician', departmentId: null, commissionPct: null, isActive: true });
    setOpen(true);
  };

  const startEdit = (u: any) => {
    setEditing({ ...u, password: '' });
    setOpen(true);
  };

  const save = async () => {
    try {
      if (!editing) return;
      if (editing._id) {
        const body: any = {
          name: editing.name,
          username: editing.username,
          role: editing.role,
          departmentId: editing.departmentId || null,
          isActive: editing.isActive,
          commissionPct: editing.commissionPct === '' ? null : editing.commissionPct
        };
        if (editing.password) body.password = editing.password;
        await updateUser({ id: editing._id, body }).unwrap();
      } else {
        await createUser({
          name: editing.name,
          username: editing.username,
          password: editing.password,
          role: editing.role,
          departmentId: editing.departmentId || null,
          commissionPct: editing.commissionPct === '' ? null : editing.commissionPct
        } as any).unwrap();
      }
      toast.success('تم الحفظ');
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xl font-bold">المستخدمين</div>
        <Button onClick={startCreate}>إضافة مستخدم</Button>
      </div>

      <Table>
        <thead>
          <tr>
            <Th>الاسم</Th>
            <Th>المستخدم</Th>
            <Th>الدور</Th>
            <Th>القسم</Th>
            <Th>عمولة %</Th>
            <Th>نشط</Th>
            <Th></Th>
          </tr>
        </thead>
        <tbody>
          {(users || []).map((u: any) => (
            <tr key={u._id}>
              <Td>{u.name}</Td>
              <Td>{u.username}</Td>
              <Td>{u.role}</Td>
              <Td>{(depts || []).find((d: any) => String(d._id) === String(u.departmentId))?.name || '—'}</Td>
              <Td>{u.commissionPct ?? '—'}</Td>
              <Td>{u.isActive ? 'نعم' : 'لا'}</Td>
              <Td>
                <div className="flex flex-wrap gap-2 justify-end">
                  <Button variant="ghost" onClick={() => startEdit(u)}>تعديل</Button>
                  <Button variant="danger" onClick={async () => {
                    if (!confirm('حذف المستخدم؟')) return;
                    try { await deleteUser(u._id).unwrap(); toast.success('تم الحذف'); }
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
        title={editing?._id ? 'تعديل مستخدم' : 'إضافة مستخدم'}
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
          <Input label="اسم المستخدم" value={editing?.username || ''} onChange={(e) => setEditing((x: any) => ({ ...x, username: e.target.value }))} />
          <Input label={editing?._id ? 'كلمة مرور جديدة (اختياري)' : 'كلمة المرور'} type="password" value={editing?.password || ''} onChange={(e) => setEditing((x: any) => ({ ...x, password: e.target.value }))} />
          <Select label="الدور" value={editing?.role || 'technician'} onChange={(e) => setEditing((x: any) => ({ ...x, role: e.target.value }))}>
            <option value="super_admin">super_admin</option>
            <option value="admin">admin</option>
            <option value="monitor">monitor</option>
            <option value="technician">technician</option>
            <option value="data_entry">data_entry</option>
          </Select>
          <Select label="القسم" value={editing?.departmentId || ''} onChange={(e) => setEditing((x: any) => ({ ...x, departmentId: e.target.value || null }))}>
            <option value="">—</option>
            {(depts || []).map((d: any) => <option key={d._id} value={String(d._id)}>{d.name}</option>)}
          </Select>
          <Input label="عمولة % (اختياري)" type="number" value={editing?.commissionPct ?? ''} onChange={(e) => setEditing((x: any) => ({ ...x, commissionPct: e.target.value === '' ? null : Number(e.target.value) }))} />
          <Select label="نشط" value={editing?.isActive ? '1' : '0'} onChange={(e) => setEditing((x: any) => ({ ...x, isActive: e.target.value === '1' }))}>
            <option value="1">نعم</option>
            <option value="0">لا</option>
          </Select>
        </div>
      </Modal>
    </div>
  );
}
