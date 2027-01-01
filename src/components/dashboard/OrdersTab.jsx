import { useMemo, useState } from 'react';
import { Download, Eye, ReceiptText, RefreshCw, Search, X } from 'lucide-react';
import StatusBadge from '../StatusBadge.jsx';
import { downloadCsv, timestampForFilename } from '../../lib/csv.js';
import { formatDate, formatMoney, paymentLabel, paymentStatusLabel, statusLabel } from '../../lib/format.js';
import { useToast } from '../../context/ToastContext.jsx';

const STATUS_FILTERS = [
  'placed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export default function OrdersTab({ orders, loading, onRefresh, onOpenOrder, readOnly = false }) {
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const base = { all: orders.length };
    for (const status of STATUS_FILTERS) base[status] = 0;
    for (const order of orders) {
      if (base[order.status] !== undefined) base[order.status] += 1;
    }
    return base;
  }, [orders]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
      const haystack = `${order.code} ${order.customer.name} ${order.customer.email} ${order.trackingNumber}`.toLowerCase();
      return matchesStatus && (!search || haystack.includes(search));
    });
  }, [orders, statusFilter, query]);

  const filtersActive = statusFilter !== 'all' || query.trim() !== '';
  const activeRevenue = useMemo(
    () =>
      orders
        .filter((order) => order.status !== 'cancelled')
        .reduce((sum, order) => sum + Math.round(order.total * 100), 0) / 100,
    [orders]
  );

  const exportCsv = () => {
    if (filtered.length === 0) return;
    const rows = [
      [
        'Order code',
        'Tracking number',
        'Placed at',
        'Customer',
        'Email',
        'Phone',
        'Address line 1',
        'Address line 2',
        'City',
        'State',
        'Postal code',
        'Country',
        'Payment method',
        'Payment status',
        'Status',
        'Items',
        'Subtotal (USD)',
        'Shipping (USD)',
        'Total (USD)',
      ],
      ...filtered.map((order) => [
        order.code,
        order.trackingNumber,
        order.createdAt,
        order.customer.name,
        order.customer.email,
        order.address.phone,
        order.address.line1,
        order.address.line2,
        order.address.city,
        order.address.state,
        order.address.postalCode,
        order.address.country,
        paymentLabel(order.paymentMethod),
        paymentStatusLabel(order.paymentStatus),
        statusLabel(order.status),
        order.items.map((item) => `${item.name} x${item.quantity}`).join('; '),
        order.subtotal,
        order.shipping,
        order.total,
      ]),
    ];
    downloadCsv(`orders-${timestampForFilename()}.csv`, rows);
    toast(`Exported ${filtered.length} ${filtered.length === 1 ? 'order' : 'orders'} to CSV`);
  };

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 rounded-[1.75rem] border border-forest-900/8 bg-white/75 p-5 shadow-card sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold leading-tight text-forest-950">
            Orders
          </h2>
          <p className="mt-1 text-sm text-forest-700/70">
            {orders.length} {orders.length === 1 ? 'order' : 'orders'} in total ·{' '}
            {counts.placed + counts.processing + counts.shipped + counts.out_for_delivery} still
            being fulfilled · {formatMoney(activeRevenue)} in sales
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-full border border-forest-900/15 bg-white px-4 py-2.5 text-xs font-bold text-forest-900 transition hover:bg-forest-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 rounded-full border border-forest-900/15 bg-white px-4 py-2.5 text-xs font-bold text-forest-900 transition hover:bg-forest-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh orders
          </button>
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-forest-900/8 bg-white/75 shadow-card">
        <div className="flex flex-col gap-4 border-b border-forest-900/8 p-5 sm:p-6">
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-0.5" role="group" aria-label="Filter orders by status">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              aria-pressed={statusFilter === 'all'}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                statusFilter === 'all'
                  ? 'bg-forest-900 text-cream-50'
                  : 'border border-forest-900/12 bg-white text-forest-800 hover:border-forest-900/30'
              }`}
            >
              All <span className="ml-1 tabular-nums opacity-70">{counts.all}</span>
            </button>
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  aria-pressed={active}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-forest-900 text-cream-50'
                      : 'border border-forest-900/12 bg-white text-forest-800 hover:border-forest-900/30'
                  }`}
                >
                  {statusLabel(status)}
                  <span className="ml-1 tabular-nums opacity-70">{counts[status]}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:max-w-sm">
            <label htmlFor="dashboard-order-search" className="sr-only">
              Search orders
            </label>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-500"
              aria-hidden="true"
            />
            <input
              id="dashboard-order-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search order #, customer, tracking #…"
              className="field-input py-2.5 pl-11 pr-9 text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear order search"
                className="absolute right-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-forest-500 transition hover:bg-forest-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {loading && orders.length === 0 ? (
          <div className="animate-pulse space-y-4 p-6">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex items-center gap-4">
                <div className="h-5 w-24 rounded-full bg-forest-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/4 rounded-full bg-forest-100" />
                  <div className="h-3 w-1/3 rounded-full bg-forest-100/70" />
                </div>
                <div className="h-7 w-24 rounded-full bg-forest-100" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-forest-100 text-forest-600">
              <ReceiptText className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-5 font-display text-2xl font-semibold text-forest-950">
              {orders.length === 0 ? 'No orders yet.' : 'No orders match that view.'}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-forest-700/70">
              {orders.length === 0
                ? 'Place a demo order from the storefront and it will show up here, ready to be processed.'
                : 'Try a different status filter or search term.'}
            </p>
            {orders.length > 0 && filtersActive && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setQuery('');
                }}
                className="mt-6 rounded-full border border-forest-900/15 bg-white px-5 py-2.5 text-sm font-bold text-forest-900 transition hover:bg-forest-50"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left">
              <thead>
                <tr className="border-b border-forest-900/8 text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
                  <th scope="col" className="px-6 py-3.5">Order</th>
                  <th scope="col" className="px-4 py-3.5">Customer</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Total</th>
                  <th scope="col" className="px-4 py-3.5">Payment</th>
                  <th scope="col" className="px-4 py-3.5">Status</th>
                  <th scope="col" className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest-900/8">
                {filtered.map((order) => {
                  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
                  return (
                    <tr key={order.id} className="transition hover:bg-forest-50/60">
                      <td className="px-6 py-4 align-middle">
                        <p className="font-display text-base font-semibold text-forest-950">
                          {order.code}
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold text-forest-500">
                          {formatDate(order.createdAt)} · {units}{' '}
                          {units === 1 ? 'item' : 'items'}
                        </p>
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <p className="max-w-[200px] truncate text-sm font-bold text-forest-950">
                          {order.customer.name}
                        </p>
                        <p className="mt-0.5 max-w-[200px] truncate text-[11px] font-medium text-forest-600">
                          {order.customer.email}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-right align-middle text-sm font-extrabold tabular-nums text-forest-950">
                        {formatMoney(order.total)}
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <p className="text-xs font-bold text-forest-900">
                          {paymentLabel(order.paymentMethod)}
                        </p>
                        <p
                          className={`mt-0.5 text-[11px] font-bold ${
                            order.paymentStatus === 'paid'
                              ? 'text-forest-600'
                              : order.paymentStatus === 'refunded'
                                ? 'text-sky-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {paymentStatusLabel(order.paymentStatus)}
                        </p>
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="px-6 py-4 text-right align-middle">
                        <button
                          type="button"
                          onClick={() => onOpenOrder(order)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-forest-900 px-4 py-2 text-xs font-bold text-cream-50 transition hover:bg-forest-800"
                          aria-label={`${readOnly ? 'View' : 'Open'} order ${order.code}`}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          {readOnly ? 'View' : 'Manage'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <p className="border-t border-forest-900/8 px-6 py-3.5 text-[11px] font-medium text-forest-600">
            Showing {filtered.length} of {orders.length} {orders.length === 1 ? 'order' : 'orders'}.
            {readOnly
              ? ' Open an order to view its details. This is read-only demo data.'
              : ' Open an order to advance its status or cancel it.'}
          </p>
        )}
      </section>
    </div>
  );
}
