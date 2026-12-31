import { useMemo, useState } from 'react';
import {
  Award,
  RefreshCw,
  Repeat,
  Search,
  UserRound,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { formatDate, formatMoney } from '../../lib/format.js';

function initials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

const AVATAR_TONES = [
  'bg-forest-900 text-sun-300',
  'bg-clay-100 text-clay-700',
  'bg-sun-100 text-amber-800',
  'bg-sky-100 text-sky-800',
  'bg-forest-100 text-forest-700',
];

export default function CustomersTab({ data, loading, onRefresh }) {
  const [query, setQuery] = useState('');
  const customers = data?.customers ?? [];
  const stats = data?.stats ?? {
    totalCustomers: 0,
    repeatCustomers: 0,
    activeCustomers: 0,
    lifetimeRevenue: 0,
    averageLifetimeValue: 0,
  };

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return customers;
    return customers.filter((customer) =>
      `${customer.name} ${customer.email} ${customer.city ?? ''} ${customer.country ?? ''}`
        .toLowerCase()
        .includes(search)
    );
  }, [customers, query]);

  const summary = [
    {
      label: 'Total customers',
      value: String(stats.totalCustomers),
      hint: `${stats.activeCustomers} with at least one active order`,
      icon: Users,
      iconClass: 'bg-forest-900 text-sun-300',
    },
    {
      label: 'Repeat customers',
      value: String(stats.repeatCustomers),
      hint: 'More than one order placed',
      icon: Repeat,
      iconClass: 'bg-clay-100 text-clay-700',
    },
    {
      label: 'Lifetime revenue',
      value: formatMoney(stats.lifetimeRevenue),
      hint: 'Non-cancelled orders, all time',
      icon: Wallet,
      iconClass: 'bg-sun-100 text-amber-800',
    },
    {
      label: 'Avg. lifetime value',
      value: formatMoney(stats.averageLifetimeValue),
      hint: 'Revenue per customer',
      icon: Award,
      iconClass: 'bg-sky-50 text-sky-700',
    },
  ];

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 rounded-[1.75rem] border border-forest-900/8 bg-white/75 p-5 shadow-card sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold leading-tight text-forest-950">
            Customers
          </h2>
          <p className="mt-1 text-sm text-forest-700/70">
            Built from your order history — no accounts needed in this demo store.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 self-start rounded-full border border-forest-900/15 bg-white px-4 py-2.5 text-xs font-bold text-forest-900 transition hover:bg-forest-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh customers
        </button>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map((item) => {
          const Icon = item.icon;
          return (
            <section
              key={item.label}
              className="rounded-[1.75rem] border border-forest-900/8 bg-white/75 p-5 shadow-card"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
                  {item.label}
                </p>
                <span className={`grid h-10 w-10 place-items-center rounded-2xl ${item.iconClass}`}>
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 font-display text-[1.85rem] font-semibold leading-none tracking-tight text-forest-950">
                {item.value}
              </p>
              <p className="mt-2.5 text-xs font-medium text-forest-600">{item.hint}</p>
            </section>
          );
        })}
      </div>

      <section className="rounded-[1.75rem] border border-forest-900/8 bg-white/75 shadow-card">
        <div className="flex flex-col gap-4 border-b border-forest-900/8 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h3 className="font-display text-xl font-semibold text-forest-950">Customer directory</h3>
            <p className="mt-0.5 text-xs text-forest-600">
              Ranked by total spend. Cancelled orders are not counted as spend.
            </p>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <label htmlFor="dashboard-customer-search" className="sr-only">
              Search customers
            </label>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-500"
              aria-hidden="true"
            />
            <input
              id="dashboard-customer-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, email or city…"
              className="field-input py-2.5 pl-11 pr-9 text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear customer search"
                className="absolute right-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-forest-500 transition hover:bg-forest-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-forest-100 text-forest-600">
              <UserRound className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-5 font-display text-2xl font-semibold text-forest-950">
              {customers.length === 0 ? 'No customers yet.' : 'No customers match that search.'}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-forest-700/70">
              {customers.length === 0
                ? 'Customers appear here automatically after their first order is placed.'
                : 'Try a different name, email or city.'}
            </p>
            {customers.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-6 rounded-full border border-forest-900/15 bg-white px-5 py-2.5 text-sm font-bold text-forest-900 transition hover:bg-forest-50"
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-forest-900/8 text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
                  <th scope="col" className="px-6 py-3.5">Customer</th>
                  <th scope="col" className="px-4 py-3.5">Location</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Orders</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Total spent</th>
                  <th scope="col" className="px-6 py-3.5 text-right">Last order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest-900/8">
                {filtered.map((customer, index) => (
                  <tr key={customer.email} className="transition hover:bg-forest-50/60">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        <span
                          className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl font-display text-sm font-bold ${
                            AVATAR_TONES[index % AVATAR_TONES.length]
                          }`}
                          aria-hidden="true"
                        >
                          {initials(customer.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-sm font-bold text-forest-950">
                            <span className="truncate">{customer.name}</span>
                            {index === 0 && customer.totalSpent > 0 && (
                              <span
                                className="shrink-0 rounded-full bg-sun-200 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-forest-900"
                                title="Highest total spend"
                              >
                                Top
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] font-medium text-forest-600">
                            {customer.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs font-semibold text-forest-700">
                      {[customer.city, customer.country].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <p className="text-sm font-extrabold tabular-nums text-forest-950">
                        {customer.totalOrders}
                      </p>
                      {customer.cancelledOrders > 0 && (
                        <p className="mt-0.5 text-[10px] font-bold text-forest-500">
                          {customer.cancelledOrders} cancelled
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right text-sm font-extrabold tabular-nums text-forest-950">
                      {formatMoney(customer.totalSpent)}
                    </td>
                    <td className="px-6 py-4 text-right text-xs font-semibold text-forest-700">
                      {formatDate(customer.lastOrderAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <p className="border-t border-forest-900/8 px-6 py-3.5 text-[11px] font-medium text-forest-600">
            Showing {filtered.length} of {customers.length}{' '}
            {customers.length === 1 ? 'customer' : 'customers'}.
          </p>
        )}
      </section>
    </div>
  );
}
