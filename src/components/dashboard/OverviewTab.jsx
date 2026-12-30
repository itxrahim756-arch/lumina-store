import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CircleDollarSign,
  Clock,
  Package,
  PackageSearch,
  ReceiptText,
  TrendingUp,
  TriangleAlert,
} from 'lucide-react';
import ProductImage from '../ProductImage.jsx';
import StatusBadge from '../StatusBadge.jsx';
import { formatMoney, formatShortDate } from '../../lib/format.js';

function Card({ children, className = '' }) {
  return (
    <section
      className={`min-w-0 rounded-[1.75rem] border border-forest-900/8 bg-white/75 p-5 shadow-card sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

function CardHeading({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-forest-100 text-forest-700">
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-xl font-semibold leading-tight text-forest-950">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs font-medium text-forest-600">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function SalesChart({ salesByDay }) {
  const maxValue = Math.max(
    1,
    ...salesByDay.map((day) => Math.max(Number(day.revenue) || 0, Number(day.profit) || 0))
  );
  const weekRevenue = salesByDay.reduce((sum, day) => sum + (Number(day.revenue) || 0), 0);
  const weekProfit = salesByDay.reduce((sum, day) => sum + (Number(day.profit) || 0), 0);
  const weekOrders = salesByDay.reduce((sum, day) => sum + (Number(day.orders) || 0), 0);

  const heightFor = (value) => {
    const amount = Number(value) || 0;
    if (amount <= 0) return 0;
    return Math.max(5, Math.round((amount / maxValue) * 100));
  };

  return (
    <Card className="flex h-full flex-col">
      <CardHeading
        icon={BarChart3}
        title="Sales over the last 7 days"
        subtitle="Revenue and profit by order date (UTC). Cancelled orders are left out."
      />

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-bold text-forest-700">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-forest-600" aria-hidden="true" />
          Revenue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-clay-400" aria-hidden="true" />
          Profit
        </span>
        <span className="ml-auto text-forest-500">Peak day {formatMoney(maxValue)}</span>
      </div>

      <div className="mt-4 flex-1">
        <div className="relative">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 flex h-44 flex-col justify-between"
            aria-hidden="true"
          >
            {[0, 1, 2, 3].map((line) => (
              <span key={line} className="block border-t border-dashed border-forest-900/8" />
            ))}
          </div>

          <div className="relative grid grid-cols-7 items-end gap-1.5 sm:gap-3">
            {salesByDay.map((day) => {
              // Each column shrinks to fit narrow screens; money labels appear from sm up.
              const revenueHeight = heightFor(day.revenue);
              const profitHeight = heightFor(day.profit);
              const title = `${day.label}: ${formatMoney(day.revenue)} revenue, ${formatMoney(
                day.profit
              )} profit, ${day.orders} ${day.orders === 1 ? 'order' : 'orders'}`;
              return (
                <div
                  key={day.date}
                  className="group flex min-w-0 flex-col items-center"
                  title={title}
                  aria-label={title}
                  role="img"
                >
                  <div className="flex h-44 w-full items-end justify-center gap-1 sm:gap-2">
                    <div
                      className="w-3 rounded-t-md bg-forest-600 transition-all duration-500 group-hover:bg-forest-800 sm:w-5"
                      style={{ height: `${revenueHeight}%` }}
                    >
                      <span className="sr-only">Revenue {formatMoney(day.revenue)}</span>
                    </div>
                    <div
                      className="w-3 rounded-t-md bg-clay-400 transition-all duration-500 group-hover:bg-clay-600 sm:w-5"
                      style={{ height: `${profitHeight}%` }}
                    >
                      <span className="sr-only">Profit {formatMoney(day.profit)}</span>
                    </div>
                  </div>
                  <span className="mt-2.5 text-[11px] font-extrabold text-forest-800">
                    {day.label}
                  </span>
                  <span className="mt-0.5 hidden text-[10px] font-semibold tabular-nums text-forest-500 sm:block">
                    {day.orders > 0 ? formatMoney(day.revenue) : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-forest-900/8 pt-4">
        <div>
          <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
            Week revenue
          </dt>
          <dd className="mt-1 font-display text-lg font-semibold text-forest-950">
            {formatMoney(weekRevenue)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
            Week profit
          </dt>
          <dd className="mt-1 font-display text-lg font-semibold text-forest-950">
            {formatMoney(weekProfit)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
            Week orders
          </dt>
          <dd className="mt-1 font-display text-lg font-semibold text-forest-950">{weekOrders}</dd>
        </div>
      </dl>
    </Card>
  );
}

export default function OverviewTab({ data, onNavigate, onOpenOrder }) {
  const { stats, salesByDay, lowStock, recentOrders, topProducts } = data;

  const margin =
    stats.totalRevenue > 0
      ? Math.round((stats.totalProfit / stats.totalRevenue) * 1000) / 10
      : 0;

  const primaryStats = [
    {
      label: 'Total revenue',
      value: formatMoney(stats.totalRevenue),
      hint: 'From non-cancelled orders',
      icon: CircleDollarSign,
      iconClass: 'bg-forest-900 text-sun-300',
    },
    {
      label: 'Gross profit',
      value: formatMoney(stats.totalProfit),
      hint: `${margin.toFixed(1)}% margin on sales`,
      icon: TrendingUp,
      iconClass: 'bg-clay-100 text-clay-700',
    },
    {
      label: 'Orders',
      value: String(stats.totalOrders),
      hint: `${stats.unitsSold} units sold in total`,
      icon: ReceiptText,
      iconClass: 'bg-sun-100 text-amber-800',
    },
    {
      label: 'Pending orders',
      value: String(stats.pendingOrders),
      hint: 'Not yet delivered or cancelled',
      icon: Clock,
      iconClass: 'bg-sky-50 text-sky-700',
    },
  ];

  const secondaryStats = [
    {
      label: 'Avg. order',
      title: 'Average order value',
      value: formatMoney(stats.averageOrderValue),
      icon: ReceiptText,
    },
    { label: 'Units sold', title: 'Units sold', value: String(stats.unitsSold), icon: Package },
    {
      label: 'Products',
      title: 'Products in store',
      value: String(stats.totalProducts),
      icon: PackageSearch,
    },
    {
      label: 'Low stock',
      title: 'Low-stock products (5 or fewer left)',
      value: String(stats.lowStockCount),
      icon: TriangleAlert,
      alert: stats.lowStockCount > 0,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Primary stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {primaryStats.map((item) => {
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
              <p className="mt-3 font-display text-[2rem] font-semibold leading-none tracking-tight text-forest-950">
                {item.value}
              </p>
              <p className="mt-2.5 text-xs font-medium text-forest-600">{item.hint}</p>
            </section>
          );
        })}
      </div>

      {/* Secondary stat strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {secondaryStats.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              title={item.title}
              className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 ${
                item.alert
                  ? 'border-clay-200 bg-clay-50'
                  : 'border-forest-900/8 bg-white/55'
              }`}
            >
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                  item.alert ? 'bg-clay-100 text-clay-700' : 'bg-forest-50 text-forest-600'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[10px] font-extrabold uppercase tracking-[0.12em] text-forest-500">
                  {item.label}
                </p>
                <p className="mt-0.5 text-lg font-extrabold leading-none tabular-nums text-forest-950">
                  {item.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Chart + low stock */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <SalesChart salesByDay={salesByDay} />

        <Card className="flex h-full flex-col">
          <CardHeading
            icon={TriangleAlert}
            title="Low stock"
            subtitle="Five or fewer left on the shelf"
            action={
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-forest-900/12 bg-white px-3 py-1.5 text-[11px] font-bold text-forest-800 transition hover:bg-forest-50"
              >
                Manage
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            }
          />

          {lowStock.length === 0 ? (
            <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-2xl bg-forest-50 px-5 py-10 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
                <PackageSearch className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-bold text-forest-950">Everything is well stocked.</p>
              <p className="mt-1 text-xs leading-5 text-forest-600">
                Products will show up here as soon as their stock drops to 5 or fewer.
              </p>
            </div>
          ) : (
            <ul className="mt-5 flex-1 divide-y divide-forest-900/8">
              {lowStock.map((product) => (
                <li key={product.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-12 w-12 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-forest-950">{product.name}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-forest-500">
                      {product.category}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                      product.quantity <= 0
                        ? 'bg-forest-950 text-cream-50'
                        : 'bg-clay-100 text-clay-700'
                    }`}
                  >
                    {product.quantity <= 0 ? 'Sold out' : `${product.quantity} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-auto flex items-start gap-2.5 rounded-2xl bg-sun-100/70 px-3.5 py-3 text-[11px] leading-5 text-forest-800">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay-600" aria-hidden="true" />
            <p>
              Low stock means 5 or fewer left on the shelf. Restock popular pieces from the
              Products tab before they sell out.
            </p>
          </div>
        </Card>
      </div>

      {/* Top products + recent orders */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeading
            icon={TrendingUp}
            title="Top products"
            subtitle="Best sellers by units, excluding cancelled orders"
          />
          {topProducts.length === 0 ? (
            <div className="mt-6 rounded-2xl bg-forest-50 px-5 py-10 text-center">
              <p className="text-sm font-bold text-forest-950">No sales just yet.</p>
              <p className="mt-1 text-xs leading-5 text-forest-600">
                Once orders start coming in, your best sellers will be ranked here.
              </p>
            </div>
          ) : (
            <ol className="mt-5 space-y-3">
              {topProducts.map((item, index) => (
                <li key={item.productId ?? item.name} className="flex items-center gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest-900 font-display text-xs font-bold text-sun-300">
                    {index + 1}
                  </span>
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-12 w-12 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-forest-950">{item.name}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-forest-600">
                      {item.unitsSold} {item.unitsSold === 1 ? 'unit' : 'units'} sold
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums text-forest-950">
                    {formatMoney(item.revenue)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card>
          <CardHeading
            icon={ReceiptText}
            title="Recent orders"
            subtitle="The five latest orders in the store"
            action={
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-forest-900/12 bg-white px-3 py-1.5 text-[11px] font-bold text-forest-800 transition hover:bg-forest-50"
              >
                View all
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            }
          />
          {recentOrders.length === 0 ? (
            <div className="mt-6 rounded-2xl bg-forest-50 px-5 py-10 text-center">
              <p className="text-sm font-bold text-forest-950">No orders yet.</p>
              <p className="mt-1 text-xs leading-5 text-forest-600">
                Place a test order from the storefront and it will appear here instantly.
              </p>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-forest-900/8">
              {recentOrders.map((order) => (
                <li key={order.id}>
                  <button
                    type="button"
                    onClick={() => onOpenOrder(order)}
                    className="group flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-forest-50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-display text-base font-semibold text-forest-950">
                          {order.code}
                        </span>
                        <span className="text-[11px] font-semibold text-forest-500">
                          {formatShortDate(order.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-forest-600">
                        {order.customer.name} · {formatMoney(order.total)}
                      </p>
                    </div>
                    <StatusBadge status={order.status} />
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-forest-400 transition group-hover:text-clay-600"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
