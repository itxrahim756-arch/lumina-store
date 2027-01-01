import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardCheck,
  Info,
  MapPin,
  Package,
  PackageSearch,
  PartyPopper,
  RefreshCw,
  Truck,
  XCircle,
} from 'lucide-react';
import LoginGate from '../components/LoginGate.jsx';
import ProductImage from '../components/ProductImage.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { api } from '../lib/api.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  formatDate,
  formatMoney,
  paymentLabel,
  paymentStatusLabel,
  statusLabel,
} from '../lib/format.js';

const STEPS = [
  { key: 'placed', icon: ClipboardCheck },
  { key: 'processing', icon: Package },
  { key: 'shipped', icon: Truck },
  { key: 'out_for_delivery', icon: MapPin },
  { key: 'delivered', icon: PartyPopper },
];

function TimelineCircle({ step, index, currentIndex, cancelled, size = 'lg' }) {
  const Icon = step.icon;
  const dimension = size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  let tone = 'border border-forest-900/10 bg-white text-forest-300';
  if (!cancelled) {
    if (index < currentIndex) tone = 'bg-forest-700 text-cream-50 shadow-card';
    else if (index === currentIndex) tone = 'bg-clay-500 text-white ring-4 ring-clay-200';
  }
  return (
    <span
      className={`relative z-10 grid ${dimension} shrink-0 place-items-center rounded-full transition ${tone}`}
    >
      <Icon className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} aria-hidden="true" />
    </span>
  );
}

export default function TrackingPage() {
  const { id } = useParams();
  const { user, authReady } = useAuth();
  const [searchParams] = useSearchParams();
  const justPlaced = searchParams.get('placed') === '1';

  const [order, setOrder] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!authReady) return undefined;
    if (!user) {
      setOrder(null);
      setStatus('idle');
      setError('');
      return undefined;
    }
    let cancelled = false;
    setStatus('loading');
    setError('');
    setOrder(null);
    api
      .get(`/orders/${id}`)
      .then((data) => {
        if (cancelled) return;
        setOrder(data.order);
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey, user, authReady]);

  if (authReady && !user) {
    return (
      <LoginGate
        eyebrow="Order tracking"
        title="Sign in to view this order."
        description="Order details are private to the account that placed them. Sign in with the email you used at checkout to follow its progress."
        note={
          isSupabaseConfigured
            ? 'Only the account that placed the order (or an administrator) can view it.'
            : 'Order tracking requires Supabase Auth to be configured on the server.'
        }
      />
    );
  }

  if (!authReady || status === 'loading' || status === 'idle') {
    return (
      <div className="mx-auto max-w-6xl animate-pulse px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-4 w-28 rounded-full bg-forest-100" />
        <div className="mt-8 h-10 w-64 rounded-2xl bg-forest-100" />
        <div className="mt-3 h-4 w-48 rounded-full bg-forest-100/70" />
        <div className="mt-8 h-64 rounded-[2.25rem] bg-forest-100/60" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="h-72 rounded-[2rem] bg-forest-100/60" />
          <div className="h-72 rounded-[2rem] bg-forest-100/60" />
        </div>
      </div>
    );
  }

  if (status === 'error' || !order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.75rem] bg-clay-100 text-clay-600">
          <PackageSearch className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-6 font-display text-3xl font-semibold text-forest-950 sm:text-4xl">
          We couldn’t find that order.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-forest-700/70">
          {/not found/i.test(error)
            ? 'Double-check the order link, or head to your orders page to pick it from the list.'
            : error || 'Something went wrong while loading this order.'}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-sm font-bold text-cream-50 transition hover:bg-forest-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Go to my orders
          </Link>
          {!/not found/i.test(error) && (
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className="inline-flex items-center gap-2 rounded-full border border-forest-900/15 bg-white px-5 py-3 text-sm font-bold text-forest-900 transition hover:bg-forest-100"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  const cancelled = order.status === 'cancelled';
  const currentIndex = STEPS.findIndex((step) => step.key === order.status);
  const progress =
    !cancelled && currentIndex > 0 ? (currentIndex / (STEPS.length - 1)) * 100 : 0;
  const eventByStatus = new Map(order.events.map((event) => [event.status, event]));
  const latestEvent = order.events[order.events.length - 1];
  const cancelEvent = eventByStatus.get('cancelled');
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const showThanks = justPlaced && order.status === 'placed';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-sm font-bold text-forest-700 transition hover:text-forest-950"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All orders
      </Link>

      {showThanks && (
        <div className="rise-enter mt-6 flex flex-col gap-4 rounded-[2rem] bg-forest-900 p-6 text-cream-50 shadow-lift sm:flex-row sm:items-center sm:p-7">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sun-300 text-forest-950">
            <PartyPopper className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-semibold">Thank you — your order is in!</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-cream-100/70">
              We’ve saved it under your orders. Bookmark this page and watch the timeline below as
              your order moves from our shelves to your doorstep.
            </p>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
            Order tracking
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-forest-950 sm:text-5xl">
            Order {order.code}
          </h1>
          <p className="mt-3 text-sm font-medium text-forest-700/70">
            Placed {formatDate(order.createdAt, { withTime: true })} · {units}{' '}
            {units === 1 ? 'item' : 'items'} · {order.customer.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge status={order.status} size="md" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/10 bg-white/70 px-3.5 py-1.5 text-xs font-bold text-forest-800">
            Tracking # <span className="font-extrabold">{order.trackingNumber}</span>
          </span>
        </div>
      </div>

      {/* Timeline */}
      <section className="mt-8 rounded-[2.25rem] border border-forest-900/8 bg-white/75 p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold text-forest-950">
            Where’s my order?
          </h2>
          {latestEvent && (
            <p className="text-xs font-semibold text-forest-600">
              Last update {formatDate(latestEvent.createdAt, { withTime: true })}
            </p>
          )}
        </div>

        {cancelled ? (
          <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-red-100 text-red-600">
              <XCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-2xl font-semibold text-red-800">
                This order was cancelled.
              </p>
              <p className="mt-1 text-sm leading-6 text-red-700/80">
                {cancelEvent
                  ? `${cancelEvent.note} ${formatDate(cancelEvent.createdAt, { withTime: true })}.`
                  : 'No further updates are expected for this order.'}{' '}
                {order.paymentStatus === 'refunded'
                  ? 'Your simulated payment has been marked as refunded.'
                  : 'No payment is due for this order.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop horizontal timeline */}
            <div className="relative mt-9 hidden lg:block">
              <div
                className="absolute left-[10%] right-[10%] top-6 h-1 rounded-full bg-forest-900/10"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-forest-700 transition-all duration-700"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <ol className="relative grid grid-cols-5">
                {STEPS.map((step, index) => {
                  const event = eventByStatus.get(step.key);
                  return (
                    <li key={step.key} className="flex flex-col items-center px-2 text-center">
                      <TimelineCircle
                        step={step}
                        index={index}
                        currentIndex={currentIndex}
                        cancelled={cancelled}
                      />
                      <p
                        className={`mt-3 text-sm font-bold ${
                          index <= currentIndex ? 'text-forest-950' : 'text-forest-500/60'
                        }`}
                      >
                        {statusLabel(step.key)}
                      </p>
                      <p className="mt-1 text-[11px] font-medium leading-4 text-forest-600/75">
                        {event
                          ? formatDate(event.createdAt, { withTime: true })
                          : 'Waiting for update'}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Mobile vertical timeline */}
            <ol className="mt-7 lg:hidden">
              {STEPS.map((step, index) => {
                const event = eventByStatus.get(step.key);
                const reached = index <= currentIndex;
                const lineTone = index < currentIndex ? 'bg-forest-500' : 'bg-forest-900/10';
                return (
                  <li key={step.key} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <TimelineCircle
                        step={step}
                        index={index}
                        currentIndex={currentIndex}
                        cancelled={cancelled}
                        size="sm"
                      />
                      {index < STEPS.length - 1 && (
                        <span className={`my-1 w-0.5 flex-1 rounded-full ${lineTone}`} aria-hidden="true" />
                      )}
                    </div>
                    <div className={index < STEPS.length - 1 ? 'pb-6' : ''}>
                      <p
                        className={`text-sm font-bold ${
                          reached ? 'text-forest-950' : 'text-forest-500/60'
                        }`}
                      >
                        {statusLabel(step.key)}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-forest-600/75">
                        {event
                          ? formatDate(event.createdAt, { withTime: true })
                          : 'Waiting for update'}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="space-y-6">
          {/* Items */}
          <section className="rounded-[2rem] border border-forest-900/8 bg-white/75 p-6 shadow-card sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold text-forest-950">
                Items in this order
              </h2>
              <span className="rounded-full bg-forest-100 px-3 py-1 text-[11px] font-bold text-forest-700">
                {units} {units === 1 ? 'item' : 'items'}
              </span>
            </div>
            <ul className="mt-5 divide-y divide-forest-900/8">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-16 w-16 shrink-0 rounded-2xl"
                  />
                  <div className="min-w-0 flex-1">
                    {item.productId ? (
                      <Link
                        to={`/product/${item.productId}`}
                        className="font-display text-lg font-semibold leading-tight text-forest-950 transition hover:text-forest-600"
                      >
                        {item.name}
                      </Link>
                    ) : (
                      <p className="font-display text-lg font-semibold leading-tight text-forest-950">
                        {item.name}
                      </p>
                    )}
                    <p className="mt-1 text-xs font-semibold text-forest-600">
                      {item.quantity} × {formatMoney(item.unitPrice)}
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-forest-950">
                    {formatMoney(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Event history */}
          <section className="rounded-[2rem] border border-forest-900/8 bg-white/75 p-6 shadow-card sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-forest-950">
              Tracking history
            </h2>
            <ol className="mt-5">
              {order.events.map((event, index) => {
                const last = index === order.events.length - 1;
                const isCancelled = event.status === 'cancelled';
                return (
                  <li key={event.id} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <span
                        className={`mt-1.5 h-2.5 w-2.5 rounded-full ${
                          isCancelled
                            ? 'bg-red-500'
                            : last
                              ? 'bg-clay-500 ring-4 ring-clay-100'
                              : 'bg-forest-600'
                        }`}
                        aria-hidden="true"
                      />
                      {!last && <span className="my-1 w-px flex-1 bg-forest-900/12" aria-hidden="true" />}
                    </div>
                    <div className={last ? '' : 'pb-5'}>
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <p className="text-sm font-bold text-forest-950">
                          {statusLabel(event.status)}
                        </p>
                        <p className="text-[11px] font-semibold text-forest-500">
                          {formatDate(event.createdAt, { withTime: true })}
                        </p>
                      </div>
                      <p className="mt-0.5 text-sm leading-6 text-forest-700/70">{event.note}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          {/* Delivery */}
          <section className="rounded-[2rem] border border-forest-900/8 bg-white/75 p-6 shadow-card">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-forest-100 text-forest-700">
                <MapPin className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl font-semibold text-forest-950">
                Delivering to
              </h2>
            </div>
            <address className="mt-4 text-sm not-italic leading-6 text-forest-800/80">
              <p className="font-bold text-forest-950">{order.customer.name}</p>
              <p>{order.address.line1}</p>
              {order.address.line2 && <p>{order.address.line2}</p>}
              <p>
                {order.address.city}, {order.address.state} {order.address.postalCode}
              </p>
              <p>{order.address.country}</p>
            </address>
            <div className="mt-4 space-y-1 border-t border-forest-900/8 pt-4 text-xs font-semibold text-forest-600">
              <p>Phone: {order.address.phone}</p>
              <p className="break-all">Email: {order.customer.email}</p>
            </div>
          </section>

          {/* Payment */}
          <section className="rounded-[2rem] border border-forest-900/8 bg-white/75 p-6 shadow-card">
            <h2 className="font-display text-xl font-semibold text-forest-950">Payment</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-forest-700/70">Method</dt>
                <dd className="text-right font-bold text-forest-950">
                  {paymentLabel(order.paymentMethod)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-forest-700/70">Status</dt>
                <dd
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    order.paymentStatus === 'paid'
                      ? 'bg-forest-100 text-forest-800'
                      : order.paymentStatus === 'refunded'
                        ? 'bg-sky-50 text-sky-800'
                        : 'bg-sun-100 text-amber-900'
                  }`}
                >
                  {paymentStatusLabel(order.paymentStatus)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-forest-900/8 pt-3">
                <dt className="text-forest-700/70">Subtotal</dt>
                <dd className="font-bold text-forest-950">{formatMoney(order.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-forest-700/70">Shipping</dt>
                <dd className="font-bold text-forest-950">
                  {order.shipping === 0 ? 'Free' : formatMoney(order.shipping)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-t border-forest-900/8 pt-3">
                <dt className="font-bold text-forest-950">Total</dt>
                <dd className="font-display text-2xl font-semibold text-forest-950">
                  {formatMoney(order.total)}
                </dd>
              </div>
            </dl>
          </section>

          <div className="flex items-start gap-2.5 rounded-2xl bg-sun-100/80 px-4 py-3.5 text-xs leading-5 text-forest-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-clay-600" aria-hidden="true" />
            <p>
              This is a demo order. Updates appear here as soon as they’re made in the store
              dashboard, and no real delivery or payment takes place.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
