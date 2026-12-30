import { statusLabel } from '../lib/format.js';

const TONES = {
  placed: 'border-sun-200 bg-sun-100 text-amber-900',
  processing: 'border-sky-200 bg-sky-50 text-sky-800',
  shipped: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  out_for_delivery: 'border-clay-200 bg-clay-100 text-clay-700',
  delivered: 'border-forest-200 bg-forest-100 text-forest-800',
  cancelled: 'border-red-200 bg-red-50 text-red-700',
};

const DOTS = {
  placed: 'bg-amber-500',
  processing: 'bg-sky-500',
  shipped: 'bg-indigo-500',
  out_for_delivery: 'bg-clay-500',
  delivered: 'bg-forest-600',
  cancelled: 'bg-red-500',
};

export default function StatusBadge({ status, size = 'sm' }) {
  const padding = size === 'md' ? 'px-3.5 py-1.5 text-xs' : 'px-2.5 py-1 text-[11px]';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-bold uppercase tracking-[0.08em] ${
        padding
      } ${TONES[status] ?? 'border-forest-200 bg-forest-50 text-forest-800'}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${DOTS[status] ?? 'bg-forest-500'}`}
        aria-hidden="true"
      />
      {statusLabel(status)}
    </span>
  );
}
