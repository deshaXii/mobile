import { useListUsersQuery, useListDmQuery, useSendDmMutation, useListRepairChatQuery, useSendRepairChatMutation } from '../store/api';
import { Select } from '../components/ui/Select';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { fmtDateTime } from '../lib/format';

export default function ChatPage() {
  const { data: users } = useListUsersQuery();
  const [mode, setMode] = useState<'dm'|'repair'>('dm');
  const [targetUserId, setTargetUserId] = useState('');
  const [repairId, setRepairId] = useState('');
  const [text, setText] = useState('');

  const dm = useListDmQuery(targetUserId, { skip: mode!=='dm' || !targetUserId });
  const rep = useListRepairChatQuery(repairId, { skip: mode!=='repair' || !repairId });

  const [sendDm] = useSendDmMutation();
  const [sendRepair] = useSendRepairChatMutation();

  const messages = mode==='dm' ? (dm.data||[]) : (rep.data||[]);

  const send = async () => {
    if (!text.trim()) return;
    try {
      if (mode==='dm') {
        await sendDm({ userId: targetUserId, body: { text } }).unwrap();
      } else {
        await sendRepair({ repairId, body: { text } }).unwrap();
      }
      setText('');
    } catch (e:any) {
      toast.error(e?.data?.message || 'فشل الإرسال');
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-xl font-bold">المحادثات</div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <Select label="النوع" value={mode} onChange={(e)=>setMode(e.target.value as any)}>
          <option value="dm">DM</option>
          <option value="repair">Repair Chat</option>
        </Select>

        {mode==='dm' ? (
          <Select label="المستخدم" value={targetUserId} onChange={(e)=>setTargetUserId(e.target.value)}>
            <option value="">اختر</option>
            {(users||[]).map((u:any)=><option key={u._id} value={u._id}>{u.name}</option>)}
          </Select>
        ) : (
          <Input label="Repair ID" value={repairId} onChange={(e)=>setRepairId(e.target.value)} />
        )}

        <div className="flex items-end gap-2">
          <Input label="رسالة" value={text} onChange={(e)=>setText(e.target.value)} />
          <Button onClick={send}>إرسال</Button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 h-[60vh] overflow-auto">
        {messages.map((m:any)=>(
          <div key={m._id} className="border-b border-slate-100 py-2">
            <div className="text-xs text-slate-500">{m.fromName || m.fromUserId} • {fmtDateTime(m.createdAt)}</div>
            <div className="text-sm">{m.text}</div>
          </div>
        ))}
        {messages.length===0 && <div className="text-slate-500 text-sm">لا يوجد رسائل</div>}
      </div>
    </div>
  );
}
