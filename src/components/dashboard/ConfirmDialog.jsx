import { AlertTriangle, Loader2 } from 'lucide-react';
import { useEscapeKey, useLockBodyScroll } from '../../lib/hooks.js';

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  busy = false,
  onCancel,
  onConfirm,
}) {
  useLockBodyScroll(true);
  useEscapeKey(!busy, onCancel);

  return (
    <div
      className="fade-enter fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-forest-950/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="modal-enter w-full max-w-md rounded-[2rem] border border-white/70 bg-cream-50 p-6 shadow-lift sm:p-7"
      >
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-clay-100 text-clay-700">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2
          id="confirm-title"
          className="mt-5 font-display text-2xl font-semibold leading-tight text-forest-950"
        >
          {title}
        </h2>
        <p id="confirm-message" className="mt-2 text-sm leading-6 text-forest-700/75">
          {message}
        </p>
        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-full border border-forest-900/15 bg-white px-5 py-3 text-sm font-bold text-forest-900 transition hover:bg-forest-50 disabled:opacity-50"
          >
            Keep it
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-70"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
