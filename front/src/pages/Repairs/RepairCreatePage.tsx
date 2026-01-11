import { useForm } from 'react-hook-form';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { useCreateRepairMutation, useListDepartmentsQuery, useListUsersQuery } from '../../store/api';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import React from 'react';
import QRCode from 'qrcode';

type FormValues = {
  customerName: string;
  customerPhone: string;
  deviceType: string;
  deviceModel?: string;
  deviceColor?: string;
  issue: string;
  estimatedPrice?: number;

  currentDepartmentId?: string | null;
  assignedTechnicianId?: string | null;

  warrantyEnabled?: boolean;
  warrantyPeriod?: 'week' | 'month' | '3months' | 'custom' | 'none';
  warrantyCustomDays?: number;
};

function addDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export default function RepairCreatePage() {
  const nav = useNavigate();
  const [createRepair, { isLoading }] = useCreateRepairMutation();
  const { data: departments = [] } = useListDepartmentsQuery();
  const { data: users = [] } = useListUsersQuery();

  const [postCreate, setPostCreate] = React.useState<{ open: boolean; repairNo?: number; publicToken?: string }>({ open: false });
  const [qr, setQr] = React.useState<string>('');

  const { register, handleSubmit, watch, setValue } = useForm<FormValues>({
    defaultValues: { warrantyEnabled: false, warrantyPeriod: 'none', currentDepartmentId: null, assignedTechnicianId: null }
  });

  const deptId = watch('currentDepartmentId') || null;
  const warrantyEnabled = !!watch('warrantyEnabled');
  const warrantyPeriod = watch('warrantyPeriod');

  const technicians = users.filter((u: any) => u.role === 'technician' && (!deptId || String(u.departmentId || '') === String(deptId)));

  const onSubmit = async (body: FormValues) => {
    try {
      const payload: any = { ...body };

      // compute warrantyEndAt (backend currently supports warrantyEndAt on admin update,
      // and we also send it here so it is ready once create supports it)
      if (warrantyEnabled && warrantyPeriod && warrantyPeriod !== 'none') {
        const days =
          warrantyPeriod === 'week' ? 7 :
          warrantyPeriod === 'month' ? 30 :
          warrantyPeriod === '3months' ? 90 :
          warrantyPeriod === 'custom' ? Number(body.warrantyCustomDays || 0) : 0;

        if (days > 0) {
          payload.warrantyEnabled = true;
          payload.warrantyEndAt = addDays(days);
        }
      } else {
        payload.warrantyEnabled = false;
        payload.warrantyEndAt = null;
      }

      const res = await createRepair(payload).unwrap();
      toast.success('تمت الإضافة');

      const token = res?.publicToken;
      const no = res?.repairNo;

      if (token && no) {
        setPostCreate({ open: true, publicToken: token, repairNo: no });

        const url = `${window.location.origin}/t/${token}`;
        const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 220 });
        setQr(dataUrl);
      } else {
        nav('/repairs');
      }
    } catch (e: any) {
      toast.error(e?.data?.message || 'خطأ');
    }
  };

  const trackingUrl = postCreate.publicToken ? `${window.location.origin}/t/${postCreate.publicToken}` : '';

  const printReceipt = () => {
    if (!postCreate.publicToken) return;
    const url = trackingUrl;
    const w = window.open('', '_blank', 'width=800,height=900');
    if (!w) return;

    const html = `
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="UTF-8" />
        <title>إيصال استلام</title>
        <style>
          body{font-family: Arial, sans-serif; padding:24px;}
          .row{display:flex; justify-content:space-between; gap:24px;}
          .box{border:1px solid #ddd; border-radius:12px; padding:16px; margin-top:12px;}
          h2{margin:0 0 12px 0;}
          .small{color:#666; font-size:12px;}
          table{width:100%; border-collapse:collapse;}
          td{padding:6px 0;}
          .qr{width:180px; height:180px;}
          @media print { button{display:none;} }
        </style>
      </head>
      <body>
        <h2>إيصال استلام</h2>
        <div class="small">رقم الإصلاح: ${postCreate.repairNo ?? ''}</div>

        <div class="box row">
          <div>
            <table>
              <tr><td>اسم العميل</td><td>${watch('customerName') || ''}</td></tr>
              <tr><td>الهاتف</td><td>${watch('customerPhone') || ''}</td></tr>
              <tr><td>الجهاز</td><td>${watch('deviceType') || ''}</td></tr>
              <tr><td>العطل</td><td>${watch('issue') || ''}</td></tr>
              <tr><td>التكلفة التقديرية</td><td>${watch('estimatedPrice') ?? 0}</td></tr>
              <tr><td>التاريخ</td><td>${new Date().toLocaleString('ar-EG')}</td></tr>
            </table>
          </div>
          <div style="text-align:center">
            <img class="qr" src="${qr}" />
            <div class="small" style="margin-top:6px">روابط التتبع (QR)</div>
          </div>
        </div>

        <div class="box">
          <div class="small">يمكن للعميل متابعة حالة الصيانة عبر الرابط التالي:</div>
          <div style="margin-top:8px; font-size:12px; word-break:break-all">${url}</div>
        </div>

        <button onclick="window.print()">طباعة</button>
      </body>
      </html>
    `;
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };

  return (
    <div className="p-4">
      <div className="mb-4 text-xl font-semibold">إضافة صيانة</div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Input enableVoice label="اسم العميل" {...register('customerName', { required: true })} />
        <Input enableVoice label="رقم التليفون" {...register('customerPhone', { required: true })} />
        <Input enableVoice label="نوع الجهاز" {...register('deviceType', { required: true })} />
        <Input enableVoice label="الموديل" {...register('deviceModel')} />
        <Input enableVoice label="اللون" {...register('deviceColor')} />
        <Input enableVoice label="العطل" {...register('issue', { required: true })} />

        <Input label="سعر تقديري" type="number" {...register('estimatedPrice', { valueAsNumber: true })} />

        <Select
          label="القسم"
          {...register('currentDepartmentId')}
          onChange={(e) => {
            const v = e.target.value || '';
            setValue('currentDepartmentId', v ? v : null);
            setValue('assignedTechnicianId', null);
          }}
        >
          <option value="">— اختر قسم —</option>
          {departments.map((d: any) => (
            <option key={d._id} value={d._id}>{d.name}</option>
          ))}
        </Select>

        <Select label="الفني" {...register('assignedTechnicianId')}>
          <option value="">— اختر فني —</option>
          {technicians.map((t: any) => (
            <option key={t._id} value={t._id}>{t.name}</option>
          ))}
        </Select>

        <div className="md:col-span-2 rounded-xl border border-slate-100 bg-slate-50 p-3">
          <div className="flex items-center justify-between">
            <div className="font-medium">ضمان</div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register('warrantyEnabled')} />
              تحت الضمان
            </label>
          </div>

          {warrantyEnabled && (
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <Select label="فترة الضمان" {...register('warrantyPeriod')}>
                <option value="none">— اختر —</option>
                <option value="week">أسبوع</option>
                <option value="month">شهر</option>
                <option value="3months">3 شهور</option>
                <option value="custom">مدة محددة</option>
              </Select>

              {warrantyPeriod === 'custom' && (
                <Input label="عدد الأيام" type="number" {...register('warrantyCustomDays', { valueAsNumber: true })} />
              )}
            </div>
          )}
        </div>

        <div className="md:col-span-2 flex gap-2">
          <Button disabled={isLoading} type="submit">{isLoading ? '...' : 'حفظ'}</Button>
          <Button variant="ghost" type="button" onClick={() => nav(-1)}>رجوع</Button>
        </div>
      </form>

      <Modal
        open={postCreate.open}
        title="تتبع الصيانة"
        onClose={() => { setPostCreate({ open: false }); nav('/repairs'); }}
        footer={
          <div className="flex w-full items-center justify-between">
            <Button variant="ghost" onClick={() => { setPostCreate({ open: false }); nav('/repairs'); }}>تم</Button>
            <Button onClick={printReceipt}>طباعة إيصال الاستلام</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="text-sm text-slate-600">رقم الإصلاح: <span className="font-semibold">{postCreate.repairNo}</span></div>

          {qr && (
            <div className="flex justify-center">
              <img src={qr} alt="QR" className="h-56 w-56 rounded-xl border border-slate-200 bg-white p-2" />
            </div>
          )}

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm">
            <div className="mb-1 font-medium">الرابط</div>
            <div className="break-all">{trackingUrl}</div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
