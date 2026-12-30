import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const TONES = {
  success: {
    icon: CheckCircle2,
    className: 'bg-forest-900 text-cream-50',
    iconClass: 'text-sun-300',
  },
  error: {
    icon: AlertCircle,
    className: 'bg-red-700 text-white',
    iconClass: 'text-red-100',
  },
  info: {
    icon: Info,
    className: 'bg-white text-forest-950',
    iconClass: 'text-forest-600',
  },
};

export default function ToastStack({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-5 z-[90] flex flex-col items-center gap-2 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:items-end">
      {toasts.map((item) => {
        const tone = TONES[item.tone] ?? TONES.info;
        const Icon = tone.icon;
        return (
          <div
            key={item.id}
            role={item.tone === 'error' ? 'alert' : 'status'}
            className={`toast-enter pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-soft ${tone.className}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone.iconClass}`} aria-hidden="true" />
            <p className="flex-1 leading-snug">{item.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              className="rounded-full p-0.5 opacity-70 transition hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
