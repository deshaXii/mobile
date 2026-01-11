import React from 'react';

type Props = React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string };

// Same reason as Input: forwardRef for react-hook-form.
export const Select = React.forwardRef<HTMLSelectElement, Props>(function Select(
  { label, className = '', children, ...props },
  ref
) {
  return (
    <label className="block">
      {label && <div className="mb-1 text-sm text-slate-700">{label}</div>}
      <select
        ref={ref}
        className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300 ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  );
});
