import dayjs from 'dayjs';

export function fmtDateTime(v?: string | Date | null) {
  if (!v) return '-';
  return dayjs(v).format('YYYY-MM-DD HH:mm');
}

export function money(v?: number | null) {
  if (v === null || v === undefined) return '-';
  return new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP' }).format(v);
}
