import React from 'react';

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary'|'ghost'|'danger' };
export function Button({ className='', variant='primary', ...props }: Props) {
  const base = 'inline-flex items-center justify-center px-3 py-2 rounded-lg text-sm font-medium transition';
  const styles = {
    primary: 'bg-slate-900 text-white hover:bg-slate-800',
    ghost: 'bg-white border border-slate-200 hover:bg-slate-50',
    danger: 'bg-red-600 text-white hover:bg-red-700'
  }[variant];
  return <button className={`${base} ${styles} ${className}`} {...props} />;
}
