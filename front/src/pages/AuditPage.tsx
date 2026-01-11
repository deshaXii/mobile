import { useEffect, useMemo, useRef, useState } from 'react';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import { useListAuditQuery, useResolveAuditRefsMutation } from '../store/api';
import { fmtDateTime } from '../lib/format';

type Maps = {
  users: Record<string, any>;
  repairs: Record<string, any>;
  departments: Record<string, any>;
  suppliers: Record<string, any>;
  transactions: Record<string, any>;
};

const EMPTY_MAPS: Maps = {
  users: {},
  repairs: {},
  departments: {},
  suppliers: {},
  transactions: {}
};

function shortId(id: string) {
  if (!id) return '—';
  return id.length > 10 ? `${id.slice(0, 6)}…${id.slice(-2)}` : id;
}

function actionLabel(action: string): string {
  const map: Record<string, string> = {
    'repairs.create': 'إنشاء صيانة',
    'repairs.update.core': 'تعديل بيانات الصيانة',
    'repairs.update.tech': 'تغيير الفني',
    'repairs.transfer_department': 'نقل الصيانة لقسم',
    'repairs.change_status': 'تغيير حالة الصيانة',
    'repairs.parts.add': 'إضافة قطعة غيار',
    'repairs.parts.mark_paid': 'تحديث دفع قطعة',
    'repairs.attachments.add_link': 'إضافة رابط مرفق',
    'repairs.attachments.add_file': 'رفع ملف مرفق',
    'repairs.customer_updates.add': 'إرسال تحديث للعميل',
    'departments.create': 'إنشاء قسم',
    'departments.update': 'تعديل قسم',
    'departments.assign_monitor': 'تعيين مراقب للقسم',
    'departments.add_tech': 'إضافة فني للقسم',
    'departments.remove_tech': 'حذف فني من القسم',
    'users.create': 'إنشاء مستخدم',
    'users.update': 'تعديل مستخدم',
    'suppliers.create': 'إضافة مورد',
    'suppliers.update': 'تعديل مورد',
    'suppliers.payment.create': 'تسجيل دفعة لمورد',
    'accounts.transactions.create': 'إضافة عملية مالية',
    'accounts.transactions.delete': 'حذف عملية مالية',
    'settings.update': 'تعديل الإعدادات',
    'audit.view': 'عرض سجل العمليات'
  };
  return map[action] || action;
}

function extractItems(data: any): any[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.items)) return data.data.items;
  return [];
}

function userLabelById(userId: string, maps: Maps): string {
  if (!userId) return '—';
  const u = maps?.users?.[String(userId)];
  if (!u) return shortId(String(userId));
  return u.name || u.username || shortId(String(userId));
}

function entityLabelFromRow(r: any, maps: Maps): string {
  const raw = String(r?.entity || '');
  let type = '';
  let id = '';

  if (raw.includes(':')) {
    const parts = raw.split(':');
    type = parts[0] || '';
    id = parts[1] || '';
  } else {
    type = String(r?.entityType || '');
    id = String(r?.entityId || '');
  }

  if (!type || !id) return raw || '—';

  if (type === 'user') {
    const u = maps?.users?.[id];
    return u ? `مستخدم: ${u.name || u.username}` : `مستخدم: ${shortId(id)}`;
  }

  if (type === 'repair') {
    const rep = maps?.repairs?.[id];
    if (rep) {
      const no = rep.repairNo ?? '—';
      const name = rep.customerName || '';
      return `صيانة #${no}${name ? ` — ${name}` : ''}`;
    }
    return `صيانة: ${shortId(id)}`;
  }

  if (type === 'department') {
    const d = maps?.departments?.[id];
    return d ? `قسم: ${d.name}` : `قسم: ${shortId(id)}`;
  }

  if (type === 'supplier') {
    const s = maps?.suppliers?.[id];
    return s ? `مورد: ${s.name}` : `مورد: ${shortId(id)}`;
  }

  if (type === 'transaction') {
    const t = maps?.transactions?.[id];
    return t
      ? `عملية: ${t.type || ''}${t.amount != null ? ` — ${t.amount}` : ''}`.trim()
      : `عملية: ${shortId(id)}`;
  }

  return `${type}: ${shortId(id)}`;
}

function findPartById(repairDoc: any, partId: string) {
  const parts = repairDoc?.parts;
  if (!Array.isArray(parts)) return null;
  return parts.find((p: any) => String(p?._id) === String(partId)) || null;
}

function detailsLabel(r: any, maps: Maps): string {
  const act = String(r?.action || '');
  const before = r?.before;
  const after = r?.after;
  const meta = r?.meta || {};

  if (act === 'repairs.change_status') {
    const b = before?.status;
    const a = after?.status;
    if (b && a && b !== a) return `الحالة: ${b} → ${a}`;
    if (a) return `الحالة: ${a}`;
  }

  if (act === 'repairs.transfer_department') {
    const bId = before?.currentDepartmentId;
    const aId = after?.currentDepartmentId;
    const bName = bId ? (maps.departments?.[String(bId)]?.name || shortId(String(bId))) : '—';
    const aName = aId ? (maps.departments?.[String(aId)]?.name || shortId(String(aId))) : '—';
    if (bId || aId) return `القسم: ${bName} → ${aName}`;
  }

  if (act === 'repairs.update.tech') {
    const bId = before?.assignedTechnicianId;
    const aId = after?.assignedTechnicianId;
    const bName = bId ? userLabelById(String(bId), maps) : '—';
    const aName = aId ? userLabelById(String(aId), maps) : '—';
    if (bId || aId) return `الفني: ${bName} → ${aName}`;
  }

  if (act === 'repairs.parts.mark_paid') {
    const partId = String(meta?.partId || '');
    const bPart = partId ? findPartById(before, partId) : null;
    const aPart = partId ? findPartById(after, partId) : null;

    const name = aPart?.name || bPart?.name || (partId ? `قطعة ${shortId(partId)}` : 'قطعة');
    const paid = aPart?.paid ?? bPart?.paid;
    const paidLabel = paid === true ? 'مدفوعة' : paid === false ? 'غير مدفوعة' : '—';
    return `${name} — ${paidLabel}`;
  }

  return '—';
}

export default function AuditPage() {
  const [q, setQ] = useState('');

  const queryArg = (q || '').trim() ? { q: (q || '').trim() } : undefined;
  const { data, isLoading, isError } = useListAuditQuery(queryArg);

  const [resolveRefs] = useResolveAuditRefsMutation();
  const [maps, setMaps] = useState<Maps>(EMPTY_MAPS);

  const rows: any[] = useMemo(() => extractItems(data), [data]);
  const totalFromApi = (data as any)?.total;

  const resolvePayload = useMemo(() => {
    if (!rows.length) return null;

    const userIds = new Set<string>();
    const repairIds = new Set<string>();
    const departmentIds = new Set<string>();
    const supplierIds = new Set<string>();
    const transactionIds = new Set<string>();

    for (const r of rows) {
      if (r?.user) userIds.add(String(r.user));
      if (r?.actorId) userIds.add(String(r.actorId));

      const ent = String(r?.entity || '');
      if (ent.includes(':')) {
        const [t, id] = ent.split(':');
        if (id) {
          if (t === 'repair') repairIds.add(id);
          else if (t === 'department') departmentIds.add(id);
          else if (t === 'supplier') supplierIds.add(id);
          else if (t === 'transaction') transactionIds.add(id);
          else if (t === 'user') userIds.add(id);
        }
      } else {
        const t = String(r?.entityType || '');
        const id = String(r?.entityId || '');
        if (t && id) {
          if (t === 'repair') repairIds.add(id);
          else if (t === 'department') departmentIds.add(id);
          else if (t === 'supplier') supplierIds.add(id);
          else if (t === 'transaction') transactionIds.add(id);
          else if (t === 'user') userIds.add(id);
        }
      }
    }

    return {
      userIds: Array.from(userIds),
      repairIds: Array.from(repairIds),
      departmentIds: Array.from(departmentIds),
      supplierIds: Array.from(supplierIds),
      transactionIds: Array.from(transactionIds)
    };
  }, [rows]);

  const lastResolveKeyRef = useRef<string>('');
  useEffect(() => {
    const run = async () => {
      if (!resolvePayload) {
        setMaps(EMPTY_MAPS);
        return;
      }

      const key = JSON.stringify(resolvePayload);
      if (lastResolveKeyRef.current === key) return;
      lastResolveKeyRef.current = key;

      try {
        const res: any = await resolveRefs(resolvePayload).unwrap();
        setMaps({
          users: res?.users || {},
          repairs: res?.repairs || {},
          departments: res?.departments || {},
          suppliers: res?.suppliers || {},
          transactions: res?.transactions || {}
        });
      } catch {
        setMaps(EMPTY_MAPS);
      }
    };

    run();
  }, [resolvePayload, resolveRefs]);

  const viewRows = useMemo(() => {
    return rows.map((r: any) => ({
      id: r._id || `${r.time || r.createdAt || ''}-${r.action || ''}-${r.entity || ''}`,
      time: fmtDateTime(r.time || r.createdAt),
      user: userLabelById(String(r.user || r.actorId || ''), maps),
      action: actionLabel(String(r.action || '')),
      entity: entityLabelFromRow(r, maps),
      details: detailsLabel(r, maps)
    }));
  }, [rows, maps]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xl font-bold">سجل العمليات</div>
      </div>

      <div className="max-w-xl">
        <Input
          enableVoice
          placeholder="ابحث (اسم المستخدم / العملية / رقم الصيانة...)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="mt-1 text-xs text-slate-500">
          مثال: "تغيير حالة" أو "owner" أو "صيانة" أو رقم الصيانة
        </div>
      </div>

      {/* عدّاد واضح يثبت لك هل الداتا وصلت للفرونت ولا لأ */}
      <div className="text-sm text-slate-600">
        عدد النتائج المعروضة: <span className="font-semibold">{viewRows.length}</span>
        {typeof totalFromApi === 'number' && (
          <>
            {' '}— الإجمالي في السيرفر: <span className="font-semibold">{totalFromApi}</span>
          </>
        )}
      </div>

      {isLoading && (
        <div className="flex items-center gap-2">
          <Spinner /> جاري التحميل...
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          حصل خطأ أثناء تحميل سجل العمليات.
        </div>
      )}

      <div className="overflow-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="text-slate-700">
            <tr className="border-b border-slate-200">
              <th className="px-3 py-2 text-right font-semibold">الوقت</th>
              <th className="px-3 py-2 text-right font-semibold">المستخدم</th>
              <th className="px-3 py-2 text-right font-semibold">العملية</th>
              <th className="px-3 py-2 text-right font-semibold">العنصر</th>
              <th className="px-3 py-2 text-right font-semibold">تفاصيل</th>
            </tr>
          </thead>

          <tbody>
            {viewRows.map((r: any) => (
              <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="px-3 py-2 whitespace-nowrap">{r.time}</td>
                <td className="px-3 py-2">{r.user}</td>
                <td className="px-3 py-2">{r.action}</td>
                <td className="px-3 py-2">{r.entity}</td>
                <td className="px-3 py-2 text-slate-600">{r.details}</td>
              </tr>
            ))}

            {!isLoading && viewRows.length === 0 && (
              <tr>
                <td className="px-3 py-4 text-center text-slate-500" colSpan={5}>
                  لا توجد عمليات
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
