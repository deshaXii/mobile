import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  useGetRepairQuery,
  useUpdateRepairCoreMutation,
  useChangeRepairStatusMutation,
  useAddPartMutation,
  useMarkPartPaidMutation,
  useAddAttachmentLinkMutation,
  useAddAttachmentFileMutation,
  useAddCustomerUpdateMutation,
  useCreateChangeRequestForRepairMutation,
  useListUsersQuery,
  useListDepartmentsQuery,
  useListInventoryQuery,
  useListSuppliersQuery,
  useUpdateRepairAssignmentMutation
} from '../../store/api';
import { Spinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { fmtDateTime, money } from '../../lib/format';
import { RepairStatusBadge } from '../../components/Repair/RepairStatusBadge';
import { useAppSelector } from '../../store/hooks';
import { hasPerm, PERMS } from '../../lib/permissions';

export default function RepairDetailsPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useGetRepairQuery(id!);

  const { data: users } = useListUsersQuery();
  const { data: depts } = useListDepartmentsQuery();
  const { data: inv } = useListInventoryQuery();
  const { data: suppliers } = useListSuppliersQuery();

  const [updateCore] = useUpdateRepairCoreMutation();
  const [changeStatus] = useChangeRepairStatusMutation();
  const [addPart] = useAddPartMutation();
  const [markPaid] = useMarkPartPaidMutation();
  const [addLink] = useAddAttachmentLinkMutation();
  const [addFile] = useAddAttachmentFileMutation();
  const [addUpdate] = useAddCustomerUpdateMutation();
  const [createCR] = useCreateChangeRequestForRepairMutation();
  const [updateAssignment] = useUpdateRepairAssignmentMutation();

  const perms = useAppSelector(s => s.auth.effectivePermissions);
  const user = useAppSelector(s => s.auth.user);

  const canCore = hasPerm(perms as any, PERMS.REPAIRS_UPDATE_CORE);
  const canStatus = hasPerm(perms as any, PERMS.REPAIRS_CHANGE_STATUS);
  const canReassign = hasPerm(perms as any, PERMS.REPAIRS_REASSIGN_TECH);
  const canTransferDept = hasPerm(perms as any, PERMS.REPAIRS_TRANSFER_DEPT);
  const canTracking = hasPerm(perms as any, PERMS.TRACKING_MESSAGE);
  const canMarkPaid = hasPerm(perms as any, PERMS.INVOICES_MANAGE) || hasPerm(perms as any, PERMS.INVENTORY_MANAGE);

  const [editOpen, setEditOpen] = useState(false);
  const [crOpen, setCrOpen] = useState(false);
  const [crType, setCrType] = useState('repair.edit');
  const [crReason, setCrReason] = useState('');

  const [completeOpen, setCompleteOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<'مكتمل' | 'تم التسليم'>('مكتمل');
  const [finalPrice, setFinalPrice] = useState<number>(0);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectLoc, setRejectLoc] = useState<'بالمحل' | 'مع العميل'>('بالمحل');

  const [assignDept, setAssignDept] = useState<string>('');
  const [assignTech, setAssignTech] = useState<string>('');

  const [invSearch, setInvSearch] = useState('');
  const [invSelected, setInvSelected] = useState<string>('');
  const [invQty, setInvQty] = useState<number>(1);
  const [invPaid, setInvPaid] = useState<boolean>(false);
  const [invSupplierId, setInvSupplierId] = useState<string>('');
  const [invBroughtBy, setInvBroughtBy] = useState<string>('');

  const byId = (arr: any[] | undefined, id: any) => arr?.find(x => String(x._id) === String(id));
  const techsInDept = useMemo(() => {
    const deptId = assignDept || data?.currentDepartmentId;
    if (!users || !deptId) return (users || []).filter((u: any) => u.role === 'technician' || u.role === 'monitor');
    return (users || []).filter((u: any) => String(u.departmentId) === String(deptId) && (u.role === 'technician' || u.role === 'monitor'));
  }, [users, assignDept, data?.currentDepartmentId]);

  const filteredInv = useMemo(() => {
    const q = (invSearch || '').trim().toLowerCase();
    if (!q) return inv || [];
    return (inv || []).filter((x: any) => (x.name || '').toLowerCase().includes(q) || (x.sku || '').toLowerCase().includes(q));
  }, [inv, invSearch]);

  const adminInfo = useMemo(() => {
    const createdBy = byId(users as any, (data as any)?.createdByUserId);
    const recipient = byId(users as any, (data as any)?.recipientId);
    const dept = byId(depts as any, (data as any)?.currentDepartmentId);
    const monitor = byId(users as any, (dept as any)?.monitorUserId);
    const tech = byId(users as any, (data as any)?.assignedTechnicianId);
    return {
      createdByName: createdBy?.name || '—',
      recipientName: recipient?.name || '—',
      deptName: dept?.name || '—',
      monitorName: monitor?.name || '—',
      techName: tech?.name || '—'
    };
  }, [users, depts, data]);

  if (isLoading) return <div className="flex items-center gap-2"><Spinner /> جاري التحميل...</div>;
  if (error) return <div className="text-red-600">تعذر تحميل الصيانة</div>;
  if (!data) return null;

  const openComplete = (target: 'مكتمل' | 'تم التسليم') => {
    setCompleteTarget(target);
    setFinalPrice(Number((data as any).finalPrice ?? (data as any).estimatedPrice ?? 0));
    setCompleteOpen(true);
  };

  const doChangeStatus = async (next: string) => {
    try {
      await changeStatus({ id: id!, status: next as any }).unwrap();
      toast.success('تم تغيير الحالة');
    } catch (err: any) {
      toast.error(err?.data?.message || 'فشل');
    }
  };

  const requestInstead = async (payload: any) => {
    try {
      await createCR({ id: id!, body: { type: crType, reason: crReason || 'طلب', payload } }).unwrap();
      toast.success('تم إرسال طلب للموافقة');
      setCrOpen(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل إرسال الطلب');
    }
  };

  const saveCore = async () => {
    try {
      await updateCore({
        id: id!,
        body: {
          customerName: (data as any).customerName,
          customerPhone: (data as any).customerPhone,
          deviceType: (data as any).deviceType,
          deviceColor: (data as any).deviceColor,
          issue: (data as any).issue,
          estimatedPrice: (data as any).estimatedPrice,
          finalPrice: (data as any).finalPrice
        }
      }).unwrap();
      toast.success('تم الحفظ');
      setEditOpen(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل الحفظ');
    }
  };

  const confirmComplete = async () => {
    try {
      // set final price
      await updateCore({ id: id!, body: { finalPrice: Number(finalPrice || 0) } }).unwrap();
      await changeStatus({ id: id!, status: completeTarget }).unwrap();
      toast.success('تم الإغلاق');
      setCompleteOpen(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  const confirmReject = async () => {
    try {
      await changeStatus({ id: id!, status: 'مرفوض', rejectedDeviceLocation: rejectLoc }).unwrap();
      toast.success('تم تحديث الرفض');
      setRejectOpen(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  const saveAssignment = async () => {
    const deptId = assignDept || null;
    const techId = assignTech || null;
    if (canReassign || canTransferDept) {
      try {
        await updateAssignment({ id: id!, body: { currentDepartmentId: deptId, assignedTechnicianId: techId } }).unwrap();
        toast.success('تم تحديث القسم/الفني');
      } catch (e: any) {
        toast.error(e?.data?.message || 'فشل');
      }
    } else {
      setCrType(techId ? 'repair.reassign_technician' : 'repair.transfer_department');
      setCrReason('طلب تحديث القسم/الفني');
      setCrOpen(true);
    }
  };

  const addPartFromInventory = async () => {
    try {
      const item = (inv || []).find((x: any) => String(x._id) === String(invSelected));
      if (!item) return toast.error('اختر قطعة من المخزون');
      await addPart({
        id: id!,
        body: {
          inventoryItemId: String(item._id),
          supplierId: invSupplierId || null,
          name: item.name,
          qty: Number(invQty || 1),
          unitCost: Number(item.unitCost || 0),
          paid: Boolean(invPaid),
          broughtByUserId: invBroughtBy || null,
          purchaseDate: new Date().toISOString()
        }
      }).unwrap();
      toast.success('تمت إضافة القطعة + خصم المخزون');
      setInvSelected('');
      setInvQty(1);
      setInvPaid(false);
      setInvSupplierId('');
      setInvBroughtBy('');
    } catch (e: any) {
      toast.error(e?.data?.message || 'فشل');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xl font-bold">صيانة #{(data as any).repairNo ?? '-'}</div>
          <div className="text-sm text-slate-500">آخر تحديث: {fmtDateTime((data as any).updatedAt)}</div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setEditOpen(true)}>تعديل</Button>
          {!canCore && <Button variant="ghost" onClick={() => { setCrType('repair.edit'); setCrOpen(true); }}>طلب تعديل</Button>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Box title="بيانات العميل">
          <Row label="الاسم" value={(data as any).customerName} />
          <Row label="الهاتف" value={(data as any).customerPhone} />
        </Box>

        <Box title="الجهاز">
          <Row label="النوع" value={(data as any).deviceType} />
          <Row label="اللون" value={(data as any).deviceColor} />
          <Row label="العطل" value={(data as any).issue} />
          <Row label="ضمان" value={(data as any).underWarranty ? `نعم حتى ${new Date((data as any).warrantyEndAt).toLocaleDateString('ar-EG')}` : 'لا'} />
        </Box>

        <Box title="الحالة والسعر">
          <div className="flex items-center justify-between">
            <div><RepairStatusBadge status={(data as any).status} /></div>
            <div className="text-sm">{money((data as any).finalPrice ?? (data as any).estimatedPrice)}</div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2">
            <Select label="تغيير الحالة" value={(data as any).status} onChange={(e) => {
              const next = e.target.value;
              if (next === 'مكتمل' || next === 'تم التسليم') {
                if (canStatus) openComplete(next as any);
                else { setCrType('repair.change_status'); setCrReason(`تغيير الحالة إلى ${next}`); setCrOpen(true); }
                return;
              }
              if (next === 'مرفوض') {
                if (canStatus) setRejectOpen(true);
                else { setCrType('repair.change_status'); setCrReason('طلب رفض الصيانة'); setCrOpen(true); }
                return;
              }
              if (canStatus) doChangeStatus(next);
              else { setCrType('repair.change_status'); setCrReason(`تغيير الحالة إلى ${next}`); setCrOpen(true); }
            }}>
              <option value="في الانتظار">في الانتظار</option>
              <option value="جاري العمل">جاري العمل</option>
              <option value="بانتظار العميل">بانتظار العميل</option>
              <option value="مكتمل">مكتمل</option>
              <option value="تم التسليم">تم التسليم</option>
              <option value="مرفوض">مرفوض</option>
              <option value="مرتجع">مرتجع</option>
            </Select>

            <Select label="القسم" value={assignDept || String((data as any).currentDepartmentId || '')} onChange={(e) => { setAssignDept(e.target.value); setAssignTech(''); }}>
              <option value="">—</option>
              {(depts || []).map((d: any) => <option key={d._id} value={String(d._id)}>{d.name}</option>)}
            </Select>

            <Select label="الفني" value={assignTech || String((data as any).assignedTechnicianId || '')} onChange={(e) => setAssignTech(e.target.value)}>
              <option value="">—</option>
              {techsInDept.map((t: any) => <option key={t._id} value={String(t._id)}>{t.name}</option>)}
            </Select>

            <Button onClick={saveAssignment} variant="ghost">حفظ القسم/الفني</Button>
          </div>
        </Box>
      </div>

      <Box title="بيانات إدارية">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <Mini label="مدخل البيانات" value={adminInfo.createdByName} />
          <Mini label="مستلم الجهاز" value={adminInfo.recipientName} />
          <Mini label="القسم" value={adminInfo.deptName} />
          <Mini label="مراقب القسم" value={adminInfo.monitorName} />
          <Mini label="الفني" value={adminInfo.techName} />
        </div>
      </Box>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Box title="قطع الغيار (من المخزون)">
          <div className="rounded-xl border border-slate-100 p-3 space-y-2">
            <Input label="بحث بالمخزون" value={invSearch} onChange={(e) => setInvSearch(e.target.value)} />
            <Select label="اختر قطعة" value={invSelected} onChange={(e) => setInvSelected(e.target.value)}>
              <option value="">—</option>
              {filteredInv.map((it: any) => (
                <option key={it._id} value={String(it._id)}>{it.name} (متاح: {it.stock})</option>
              ))}
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Input label="الكمية" type="number" value={invQty} onChange={(e) => setInvQty(Number(e.target.value))} />
              <Select label="مدفوع؟" value={invPaid ? '1' : '0'} onChange={(e) => setInvPaid(e.target.value === '1')}>
                <option value="0">غير مدفوع</option>
                <option value="1">مدفوع</option>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select label="المورد" value={invSupplierId} onChange={(e) => setInvSupplierId(e.target.value)}>
                <option value="">المحل</option>
                {(suppliers || []).map((s: any) => <option key={s._id} value={String(s._id)}>{s.name}</option>)}
              </Select>
              <Select label="بواسطة" value={invBroughtBy} onChange={(e) => setInvBroughtBy(e.target.value)}>
                <option value="">—</option>
                {(users || []).map((u: any) => <option key={u._id} value={String(u._id)}>{u.name}</option>)}
              </Select>
            </div>
            <Button onClick={addPartFromInventory}>إضافة + خصم من المخزون</Button>
          </div>

          <div className="mt-3 overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="text-slate-600">
                <tr className="border-b border-slate-100">
                  <th className="py-2 text-right">اسم القطعة</th>
                  <th className="py-2 text-right">الكمية</th>
                  <th className="py-2 text-right">التكلفة</th>
                  <th className="py-2 text-right">المورد</th>
                  <th className="py-2 text-right">بواسطة</th>
                  <th className="py-2 text-right">الوقت</th>
                  <th className="py-2 text-right">الدفع</th>
                </tr>
              </thead>
              <tbody>
                {((data as any).parts || []).length === 0 && (
                  <tr><td className="py-3 text-slate-500" colSpan={7}>لا توجد قطع غيار</td></tr>
                )}
                {((data as any).parts || []).map((p: any, idx: number) => {
                  const supplier = p.supplierId ? byId(suppliers as any, p.supplierId) : null;
                  const broughtBy = p.broughtBy ? byId(users as any, p.broughtBy) : null;
                  const time = p.addedAt || p.purchaseDate;
                  return (
                    <tr key={p._id || idx} className="border-b border-slate-50">
                      <td className="py-2">{p.name}</td>
                      <td className="py-2">{p.qty}</td>
                      <td className="py-2">{money((p.unitCost || 0) * (p.qty || 0))}</td>
                      <td className="py-2">{supplier?.name || 'المحل'}</td>
                      <td className="py-2">{broughtBy?.name || '—'}</td>
                      <td className="py-2">{time ? new Date(time).toLocaleString('ar-EG') : '—'}</td>
                      <td className="py-2">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs ${p.paid ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                            {p.paid ? 'مدفوع' : 'غير مدفوع'}
                          </span>
                          {canMarkPaid && (
                            <button
                              className="text-xs text-blue-600 underline"
                              onClick={async () => {
                                try {
                                  await markPaid({ id: id!, partId: p._id, paid: !p.paid }).unwrap();
                                  toast.success('تم التحديث');
                                } catch (e: any) { toast.error(e?.data?.message || 'فشل'); }
                              }}
                            >
                              {p.paid ? 'إلغاء الدفع' : 'تحديد مدفوع'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Box>

        <Box title="مرفقات">
          <div className="space-y-2">
            <Input placeholder="ضع رابط الصورة/الفيديو ثم Enter" onKeyDown={async (e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const url = (e.target as any).value;
                if (!url) return;
                try {
                  await addLink({ id: id!, body: { url } }).unwrap();
                  (e.target as any).value = '';
                  toast.success('تمت إضافة الرابط');
                } catch (err: any) { toast.error(err?.data?.message || 'فشل'); }
              }
            }} />
            <div className="flex items-center gap-2">
              <input type="file" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  await addFile({ id: id!, file: f }).unwrap();
                  toast.success('تم رفع الملف');
                } catch (err: any) { toast.error(err?.data?.message || 'فشل الرفع'); }
              }} />
              <div className="text-xs text-slate-500">رفع داخل Mongo (GridFS) لو مفعل في الباك</div>
            </div>
          </div>
          <div className="mt-3 space-y-2">
            {((data as any).attachments || []).length === 0 && <div className="text-sm text-slate-500">لا توجد ملفات/روابط</div>}
            {((data as any).attachments || []).map((a: any, idx: number) => (
              <div key={a._id || idx} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm">
                <div className="font-medium">{a.title || (a.kind === 'file' ? 'ملف' : 'رابط')}</div>
                {a.url && (
                  <a className="mt-1 inline-block break-all text-blue-600 underline" href={a.url} target="_blank" rel="noreferrer">
                    {a.url}
                  </a>
                )}
                {a.createdAt && <div className="mt-1 text-xs text-slate-500">{new Date(a.createdAt).toLocaleString('ar-EG')}</div>}
              </div>
            ))}
          </div>
        </Box>
      </div>

      <Box title="تحديثات للعميل (Public Tracking)">
        {!canTracking && <div className="text-xs text-amber-700 mb-2">ليس لديك صلاحية إرسال تحديثات للعميل</div>}
        {canTracking && (
          <Input placeholder="اكتب تحديث للعميل ثم Enter" onKeyDown={async (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const text = (e.target as any).value;
              if (!text) return;
              try {
                await addUpdate({ id: id!, body: { text, isPublic: true } }).unwrap();
                (e.target as any).value = '';
                toast.success('تم إرسال التحديث');
              } catch (err: any) { toast.error(err?.data?.message || 'فشل'); }
            }
          }} />
        )}
        <div className="mt-3 space-y-2">
          {((data as any).customerUpdates || []).length === 0 && <div className="text-sm text-slate-500">لا توجد تحديثات</div>}
          {((data as any).customerUpdates || []).map((u: any, idx: number) => (
            <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm">
              <div className="mb-1 flex items-center justify-between">
                <div className="font-medium">{u.type === 'text' ? 'رسالة' : (u.type === 'image' ? 'صورة' : u.type === 'video' ? 'فيديو' : 'تحديث')}</div>
                <div className="text-xs text-slate-500">{u.createdAt ? new Date(u.createdAt).toLocaleString('ar-EG') : ''}</div>
              </div>
              {u.text && <div className="whitespace-pre-wrap">{u.text}</div>}
              {u.fileUrl && (
                <a className="mt-2 inline-block text-blue-600 underline" href={u.fileUrl} target="_blank" rel="noreferrer">
                  فتح المرفق
                </a>
              )}
            </div>
          ))}
        </div>
      </Box>

      <Modal
        open={editOpen}
        title="تعديل بيانات الصيانة"
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>إلغاء</Button>
            {canCore ? <Button onClick={saveCore}>حفظ</Button> : <Button onClick={() => requestInstead({ op: 'edit_core' })}>طلب موافقة</Button>}
          </>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <Input label="اسم العميل" defaultValue={(data as any).customerName} onChange={(e) => ((data as any).customerName = e.target.value)} />
          <Input label="الهاتف" defaultValue={(data as any).customerPhone} onChange={(e) => ((data as any).customerPhone = e.target.value)} />
          <Input label="نوع الجهاز" defaultValue={(data as any).deviceType} onChange={(e) => ((data as any).deviceType = e.target.value)} />
          <Input label="لون" defaultValue={(data as any).deviceColor} onChange={(e) => ((data as any).deviceColor = e.target.value)} />
          <Input label="العطل" defaultValue={(data as any).issue} onChange={(e) => ((data as any).issue = e.target.value)} />
          <Input label="سعر تقديري" type="number" defaultValue={(data as any).estimatedPrice} onChange={(e) => ((data as any).estimatedPrice = Number(e.target.value))} />
          <Input label="سعر نهائي" type="number" defaultValue={(data as any).finalPrice} onChange={(e) => ((data as any).finalPrice = Number(e.target.value))} />
        </div>
      </Modal>

      <Modal
        open={completeOpen}
        title={completeTarget === 'تم التسليم' ? 'إتمام التسليم' : 'إتمام الصيانة'}
        onClose={() => setCompleteOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCompleteOpen(false)}>إلغاء</Button>
            <Button onClick={confirmComplete}>تأكيد</Button>
          </>
        }
      >
        <div className="space-y-2">
          <Input label="السعر النهائي" type="number" value={finalPrice} onChange={(e) => setFinalPrice(Number(e.target.value))} />
          <div className="text-xs text-slate-500">راجع قطع الغيار قبل الإغلاق. يمكنك إضافة قطع من المخزون بالأعلى.</div>
        </div>
      </Modal>

      <Modal
        open={rejectOpen}
        title="رفض الصيانة"
        onClose={() => setRejectOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectOpen(false)}>إلغاء</Button>
            <Button onClick={confirmReject}>تأكيد الرفض</Button>
          </>
        }
      >
        <div className="space-y-2">
          <Select label="نوع الرفض" value={rejectLoc} onChange={(e) => setRejectLoc(e.target.value as any)}>
            <option value="بالمحل">مرفوض والجهاز لسه بالمحل</option>
            <option value="مع العميل">مرفوض والعميل أخده</option>
          </Select>
        </div>
      </Modal>

      <Modal
        open={crOpen}
        title="إرسال طلب موافقة (Change Request)"
        onClose={() => setCrOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCrOpen(false)}>إلغاء</Button>
            <Button onClick={() => requestInstead({ note: crReason })}>إرسال</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <Select label="نوع الطلب" value={crType} onChange={(e) => setCrType(e.target.value)}>
            <option value="repair.edit">تعديل صيانة</option>
            <option value="repair.delete">حذف صيانة</option>
            <option value="repair.transfer_department">نقل قسم</option>
            <option value="repair.reassign_technician">تغيير فني</option>
            <option value="repair.change_status">تغيير حالة</option>
          </Select>
          <Input label="السبب/ملاحظة" value={crReason} onChange={(e) => setCrReason(e.target.value)} />
        </div>
        <div className="mt-2 text-xs text-slate-500">سيظهر الطلب للأدمن للموافقة/الرفض.</div>
      </Modal>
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

function Row({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex items-center justify-between text-sm py-1">
      <div className="text-slate-500">{label}</div>
      <div className="font-medium text-slate-900">{value ?? '-'}</div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-sm font-semibold">{value ?? '-'}</div>
    </div>
  );
}
