import React from 'react';
import { Button } from './Button';

export function Modal({
  open, title, onClose, children, footer
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="font-semibold">{title}</div>
          <Button variant="ghost" onClick={onClose}>إغلاق</Button>
        </div>
        <div className="p-4">{children}</div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-3">
          {footer}
        </div>
      </div>
    </div>
  );
}
