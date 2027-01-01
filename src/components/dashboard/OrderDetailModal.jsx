import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  Clock,
  Info,
  Loader2,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  X,
} from 'lucide-react';
import ProductImage from '../ProductImage.jsx';
import StatusBadge from '../StatusBadge.jsx';
import { api } from '../../lib/api.js';
import {
  formatDate,
  formatMoney,
  paymentLabel,
  paymentStatusLabel,
  statusLabel,
} from '../../lib/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useBackdropDismiss, useEscapeKey, useLockBodyScroll } from '../../lib/hooks.js';

const NEXT_STATUS = {
  placed: 'processing',
  processing: 'shipped',
  shipped: 'out_for_delivery',
  out_for_delivery: 'delivered',
};

const NEXT_ACTION_LABELS = {
  processing: 'Start processing',
  shipped: 'Mark as shipped',
  out_for_delivery: 'Send out for delivery',
  delivered: 'Mark as delivered',
};

const CANCELLABLE = ['placed', 'processing'];

export default function OrderDetailModal({ order, onClose, onUpdated, readOnly = false }) {
  const { toast } = useToast();
  const [updating, setUpdating] = useState(null);
  const [error, setError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);

  useLockBodyScroll(true);
  useEscapeKey(!updating, onClose);
  const overlayDismiss = useBackdropDismiss(!updating, onClose);
  const backdropDismiss = useBackdropDismiss(!updating, onClose);

  const nextStatus = NEXT_STATUS[order.status] ?? null;
  const canCancel = CANCELLABLE.includes(order.status);
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);

  const changeStatus = async (status) => {
    if (updating) return;
    setUpdating(status);
    setError('');
    try {
      const data = await api.patch(`/orders/${order.id}/status`, { status });
      onUpdated(data.order);
      setConfirmCancel(false);
      toast(
        status === 'cancelled'
          ? `Order ${order.code} cancelled`
          : `Order ${order.code} is now ${statusLabel(status).toLowerCase()}`
      );
    } catch (err) {
      setError(err.message);
      toast(err.message, 'error');
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div
      className="fade-enter fixed inset-0 z-[75] overflow-y-auto bg-forest-950/55 backdrop-blur-sm"
      {...overlayDismiss}
    >
      <div
        className="flex min-h-full items-start justify-center p-4 sm:items-center sm:p-6"
        {...backdropDismiss}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
          className="modal-enter relative my-2 w-full max-w-3xl rounded-[2rem] border border-white/70 bg-cream-50 shadow-lift"
        >
          <div className="flex items-start justify-between gap-4 border-b border-forest-900/10 px-6 py-6 sm:px-8">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
                {readOnly ? 'Demo order details · read only' : 'Order details'}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <h2
                  id="order-detail-title"
                  className="font-display text-2xl font-semibold leading-tight text-forest-950 sm:text-3xl"
                >
                  {order.code}
                </h2>
                <StatusBadge status={order.status} />
              </div>
              <p className="mt-2 text-xs font-semibold text-forest-600">
                Placed {formatDate(order.createdAt, { withTime: true })} · Tracking # {order.trackingNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={Boolean(updating)}
              aria-label="Close order details"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-forest-900/10 bg-white/70 text-forest-800 transition hover:bg-forest-100 disabled:opacity-50"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-6 px-6 py-6 sm:px-8">
            <div className="grid gap-4 sm:grid-cols-2">
              <section className="rounded-2xl border border-forest-900/8 bg-white/70 p-4">
                <h3 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-forest-500">
                  Customer
                </h3>
                <p className="mt-2 text-sm font-bold text-forest-950">{order.customer.name}</p>
                <p className="mt-1.5 flex items-center gap-2 break-all text-xs font-medium text-forest-700">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-forest-500" aria-hidden="true" />
                  {order.customer.email}
                </p>
                <p className="mt-1.5 flex items-center gap-2 text-xs font-medium text-forest-700">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-forest-500" aria-hidden="true" />
                  {order.address.phone}
                </p>
              </section>

              <section className="rounded-2xl border border-forest-900/8 bg-white/70 p-4">
                <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-forest-500">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Delivery address
                </h3>
                <address className="mt-2 text-xs not-italic leading-5 text-forest-800">
                  <p>{order.address.line1}</p>
                  {order.address.line2 && <p>{order.address.line2}</p>}
                  <p>
                    {order.address.city}, {order.address.state} {order.address.postalCode}
                  </p>
                  <p>{order.address.country}</p>
                </address>
              </section>
            </div>

            <section>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-xl font-semibold text-forest-950">
                  Items in this order
                </h3>
                <span className="rounded-full bg-forest-100 px-3 py-1 text-[11px] font-bold text-forest-700">
                  {units} {units === 1 ? 'item' : 'items'}
                </span>
              </div>
              <ul className="mt-3 divide-y divide-forest-900/8 rounded-2xl border border-forest-900/8 bg-white/70 px-4">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-3">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-12 w-12 shrink-0 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-forest-950">{item.name}</p>
                      <p className="mt-0.5 text-xs font-medium text-forest-600">
                        {item.quantity} × {formatMoney(item.unitPrice)}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold tabular-nums text-forest-950">
                      {formatMoney(item.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_240px]">
              <section>
                <h3 className="font-display text-xl font-semibold text-forest-950">
                  Tracking history
                </h3>
                <ol className="mt-3">
                  {order.events.map((event, index) => {
                    const last = index === order.events.length - 1;
                    const cancelled = event.status === 'cancelled';
                    return (
                      <li key={event.id} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <span
                            className={`mt-1.5 h-2.5 w-2.5 rounded-full ${
                              cancelled
                                ? 'bg-red-500'
                                : last
                                  ? 'bg-clay-500 ring-4 ring-clay-100'
                                  : 'bg-forest-600'
                            }`}
                            aria-hidden="true"
                          />
                          {!last && (
                            <span className="my-1 w-px flex-1 bg-forest-900/12" aria-hidden="true" />
                          )}
                        </div>
                        <div className={last ? '' : 'pb-4'}>
                          <p className="text-sm font-bold text-forest-950">
                            {statusLabel(event.status)}
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-forest-500">
                            {formatDate(event.createdAt, { withTime: true })}
                          </p>
                          <p className="mt-0.5 text-xs leading-5 text-forest-700/75">{event.note}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>

              <section className="h-fit rounded-2xl bg-forest-900 p-4 text-cream-50">
                <h3 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-cream-100/60">
                  Payment
                </h3>
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-cream-100/65">Method</dt>
                    <dd className="text-right font-bold">{paymentLabel(order.paymentMethod)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-cream-100/65">Status</dt>
                    <dd
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.06em] ${
                        order.paymentStatus === 'paid'
                          ? 'bg-sun-300 text-forest-950'
                          : order.paymentStatus === 'refunded'
                            ? 'bg-sky-200 text-sky-950'
                            : 'bg-white/15 text-cream-50'
                      }`}
                    >
                      {paymentStatusLabel(order.paymentStatus)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2">
                    <dt className="text-cream-100/65">Subtotal</dt>
                    <dd className="font-bold">{formatMoney(order.subtotal)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-cream-100/65">Shipping</dt>
                    <dd className="font-bold">
                      {order.shipping === 0 ? 'Free' : formatMoney(order.shipping)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 border-t border-white/10 pt-2.5">
                    <dt className="font-bold">Total</dt>
                    <dd className="font-display text-2xl font-semibold">
                      {formatMoney(order.total)}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="rounded-[1.5rem] border border-forest-900/8 bg-white/70 p-4 sm:p-5">
              {readOnly ? (
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sun-100 text-clay-700">
                    <Info className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-forest-950">
                      This is sample demo order data.
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-forest-600">
                      Order statuses and customer details are fictional and read-only in the public
                      demo. Sign in as an administrator to update real orders.
                    </p>
                  </div>
                </div>
              ) : order.status === 'delivered' ? (
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-forest-100 text-forest-700">
                    <PackageCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-forest-950">This order has been delivered.</p>
                    <p className="mt-0.5 text-xs leading-5 text-forest-600">
                      No further status changes are available. The tracking timeline is complete.
                    </p>
                  </div>
                </div>
              ) : order.status === 'cancelled' ? (
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-100 text-red-600">
                    <Ban className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-forest-950">This order was cancelled.</p>
                    <p className="mt-0.5 text-xs leading-5 text-forest-600">
                      {order.paymentStatus === 'refunded'
                        ? 'The simulated payment has been marked as refunded.'
                        : 'No payment is due for this order.'}{' '}
                      No further status changes are available.
                    </p>
                  </div>
                </div>
              ) : confirmCancel ? (
                <div>
                  <p className="text-sm font-bold text-forest-950">
                    Cancel order {order.code}?
                  </p>
                  <p className="mt-1 text-xs leading-5 text-forest-600">
                    This cannot be undone. The order will be left out of sales and profit figures, and
                    any stock that was set aside stays as it is (stock is not returned automatically).
                    {order.paymentStatus === 'paid'
                      ? ' The simulated payment will be marked as refunded.'
                      : ''}
                  </p>
                  <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(false)}
                      disabled={Boolean(updating)}
                      className="rounded-full border border-forest-900/15 bg-white px-4 py-2.5 text-xs font-bold text-forest-900 transition hover:bg-forest-50 disabled:opacity-50"
                    >
                      Keep the order
                    </button>
                    <button
                      type="button"
                      onClick={() => changeStatus('cancelled')}
                      disabled={Boolean(updating)}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-red-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-70"
                    >
                      {updating === 'cancelled' && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      )}
                      Yes, cancel order
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-forest-100 text-forest-700">
                      <Clock className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-forest-950">Move this order forward</p>
                      <p className="mt-0.5 text-xs leading-5 text-forest-600">
                        Customers see updates on their tracking page right away.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(true)}
                        disabled={Boolean(updating)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-3 text-xs font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        Cancel order
                      </button>
                    )}
                    {nextStatus && (
                      <button
                        type="button"
                        onClick={() => changeStatus(nextStatus)}
                        disabled={Boolean(updating)}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-xs font-bold text-cream-50 shadow-card transition hover:bg-forest-800 disabled:cursor-wait disabled:opacity-70"
                      >
                        {updating === nextStatus ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : null}
                        {NEXT_ACTION_LABELS[nextStatus]}
                        {updating !== nextStatus && (
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <p className="flex items-start gap-2 text-[11px] leading-5 text-forest-600">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {readOnly
                ? 'This is a read-only sample order from the public demo — statuses cannot be changed here, and no real shipping or payment happens.'
                : 'Orders can only move forward through the delivery steps, or be cancelled while they’re still “Order placed” or “Processing”. This is a demo store — no real shipping or payment happens.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
