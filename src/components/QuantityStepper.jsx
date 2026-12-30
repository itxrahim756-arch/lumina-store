import { Minus, Plus } from 'lucide-react';

export default function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  label = 'Quantity',
  compact = false,
}) {
  const buttonClass = compact
    ? 'grid h-7 w-7 place-items-center rounded-full text-forest-900 transition hover:bg-forest-100 disabled:cursor-not-allowed disabled:opacity-30'
    : 'grid h-9 w-9 place-items-center rounded-full text-forest-900 transition hover:bg-forest-100 disabled:cursor-not-allowed disabled:opacity-30';

  return (
    <div
      className={`inline-flex items-center rounded-full border border-forest-900/12 bg-white ${
        compact ? 'gap-0.5 p-0.5' : 'gap-1 p-1'
      }`}
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={`Decrease ${label.toLowerCase()}`}
      >
        <Minus className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
      </button>
      <span
        className={`text-center font-bold tabular-nums text-forest-950 ${
          compact ? 'w-6 text-xs' : 'w-7 text-sm'
        }`}
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={`Increase ${label.toLowerCase()}`}
      >
        <Plus className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
      </button>
    </div>
  );
}
