import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PackageSearch, RefreshCw, ShoppingBag } from 'lucide-react';
import LoginGate from '../components/LoginGate.jsx';
import ProductImage from '../components/ProductImage.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { api } from '../lib/api.js';
import { formatDate, formatMoney, paymentLabel } from '../lib/format.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';

function OrdersSkeleton() {
  return (
    <div className="mt-8 space-y-4">
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="animate-pulse rounded-[2rem] border border-forest-900/8 bg-white/60 p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="h-5 w-32 rounded-full bg-forest-100" />
            <div className="h-7 w-24 rounded-full bg-forest-100" />
          </div>
          <div className="mt-6 flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-forest-100" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 rounded-full bg-forest-100" />
              <div className="h-3 w-1/3 rounded-full bg-forest-100/70" />
            </div>
            <div className="h-6 w-20 rounded-full bg-forest-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setStatus('loading');
      return undefined;
    }
    let cancelled = false;
    setStatus('loading');
    setError('');
    api
      .get(`/orders?email=${encodeURIComponent(user.email)}`)
      .then((data) => {
        if (cancelled) return;
        setOrders(data.orders);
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
  }, [user, reloadKey]);

  if (!user) {
    return (
      <LoginGate
        eyebrow="Your orders"
        title="Sign in to see your orders."
        description="Sign in with the same account you shopped with and we’ll gather up your orders and tracking links here."
        note={
          isSupabaseConfigured
            ? 'Orders are visible only to the account that placed them.'
            : 'No password needed for the local demo profile. Order history requires Supabase Auth on the server.'
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
            Your orders
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-forest-950 sm:text-5xl">
            From cart to doorstep.
          </h1>
          <p className="mt-4 text-base leading-7 text-forest-800/65">
            Every order placed with <span className="font-bold text-forest-900">{user.email}</span>
            , with a trail you can follow from “placed” to “delivered”.
          </p>
        </div>
        <Link
          to="/#shop"
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-forest-900/15 bg-white/70 px-5 py-3 text-sm font-bold text-forest-900 transition hover:border-forest-900/35 hover:bg-white sm:self-auto"
        >
          Continue shopping
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {status === 'loading' && <OrdersSkeleton />}

      {status === 'error' && (
        <div className="mt-8 rounded-[2rem] border border-clay-200 bg-clay-50 px-6 py-14 text-center">
          <h2 className="font-display text-2xl font-semibold text-forest-950">
            We couldn’t load your orders.
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-forest-700/70">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-sm font-bold text-cream-50 transition hover:bg-forest-800"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && orders.length === 0 && (
        <div className="mt-8 rounded-[2rem] border border-forest-900/10 bg-white/60 px-6 py-16 text-center shadow-card">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.75rem] bg-forest-100 text-forest-600">
            <ShoppingBag className="h-8 w-8" aria-hidden="true" />
          </span>
          <h2 className="mt-6 font-display text-3xl font-semibold text-forest-950">
            No orders here just yet.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-forest-700/70">
            When you place your first order, it will appear here with a tracking timeline you can
            follow every step of the way.
          </p>
          <Link
            to="/#shop"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-forest-900 px-6 py-3.5 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800"
          >
            Find something lovely
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      {status === 'ready' && orders.length > 0 && (
        <div className="mt-8 space-y-4">
          {orders.map((order) => {
            const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
            return (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="group block rounded-[2rem] border border-forest-900/8 bg-white/75 p-5 shadow-card transition duration-300 hover:-translate-y-0.5 hover:border-forest-900/20 hover:bg-white hover:shadow-lift sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="font-display text-xl font-semibold text-forest-950">
                      {order.code}
                    </span>
                    <span className="text-xs font-semibold text-forest-600">
                      Placed {formatDate(order.createdAt)}
                    </span>
                  </div>
                  <StatusBadge status={order.status} />
                </div>

                <div className="mt-5 flex flex-col gap-4 border-t border-forest-900/8 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex -space-x-3">
                      {order.items.slice(0, 4).map((item) => (
                        <ProductImage
                          key={item.id}
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-14 w-14 rounded-2xl border-[3px] border-white bg-forest-50"
                        />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-forest-950">
                        {order.items[0]?.name}
                        {order.items.length > 1 ? ` + ${order.items.length - 1} more` : ''}
                      </p>
                      <p className="mt-1 text-xs font-medium text-forest-600">
                        {units} {units === 1 ? 'item' : 'items'} ·{' '}
                        {paymentLabel(order.paymentMethod)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span className="font-display text-2xl font-semibold text-forest-950">
                      {formatMoney(order.total)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-forest-800 transition group-hover:text-clay-600">
                      Track order
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {status === 'ready' && orders.length > 0 && (
        <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs font-medium text-forest-600">
          <PackageSearch className="h-3.5 w-3.5" aria-hidden="true" />
          Select any order to see its live tracking timeline.
        </p>
      )}
    </div>
  );
}
