import React from 'react';

export function Badge({ children, tone='slate' }: { children: React.ReactNode; tone?: 'slate'|'green'|'amber'|'red'|'blue' }) {
  const cls = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-green-100 text-green-700',
    amber: 'bg-amber-100 text-amber-700',
    red: 'bg-red-100 text-red-700',
    blue: 'bg-blue-100 text-blue-700'
  }[tone];
  return <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${cls}`}>{children}</span>;
}
