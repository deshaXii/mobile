import React from 'react';

export function Table({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full text-sm">{children}</table>
    </div>
  );
}

export function Th({ children }: { children: React.ReactNode }) {
  return <th className="bg-slate-50 px-3 py-2 text-right font-semibold text-slate-700">{children}</th>;
}

export function Td({ children, className='' }: { children: React.ReactNode; className?: string }) {
  return <td className={`border-t border-slate-100 px-3 py-2 ${className}`}>{children}</td>;
}
