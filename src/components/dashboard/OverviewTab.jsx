import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CircleDollarSign,
  Clock,
  Package,
  PackageSearch,
  ReceiptText,
  TrendingUp,
  TriangleAlert,
  Workflow,
} from 'lucide-react';
import ProductImage from '../ProductImage.jsx';
import StatusBadge from '../StatusBadge.jsx';
import SalesChart from './SalesChart.jsx';
import { formatMoney, formatShortDate, statusLabel } from '../../lib/format.js';

const PIPELINE_STATUSES = [
  { id: 'placed', bar: 'bg-sky-500' },
  { id: 'processing', bar: 'bg-amber-500' },
  { id: 'shipped', bar: 'bg-clay-500' },
  { id: 'out_for_delivery', bar: 'bg-violet-500' },
  { id: 'delivered', bar: 'bg-forest-500' },
  { id: 'cancelled', bar: 'bg-red-400' },
];

function Card({ children, className = '' }) {
  return (
    <section
      className={`min-w-0 rounded-[1.75rem] border border-forest-900/8 bg-white/75 p-5 shadow-card sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

function CardHeading({ icon: Icon, title, subtitle, action, tone = 'forest' }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${
            tone === 'clay' ? 'bg-clay-100 text-clay-700' : 'bg-forest-100 text-forest-700'
          }`}
        >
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

export default function OverviewTab({ data, orders = [], onNavigate, onOpenOrder, readOnly = false }) {
  const { stats, sales, lowStock, recentOrders, topProducts, thresholds, orderStatusCounts } = data;
  const [range, setRange] = useState('7d');

  const lowStockThreshold = thresholds?.lowStockThreshold ?? 5;
  const margin =
    stats.totalRevenue > 0
      ? Math.round((stats.totalProfit / stats.totalRevenue) * 1000) / 10
      : 0;

  const statusCounts = { ...(orderStatusCounts ?? {}) };
  if (!orderStatusCounts && orders.length > 0) {
    for (const order of orders) {
      statusCounts[order.status] = (statusCounts[order.status] ?? 0) + 1;
    }
  }
  const pipelineTotal = PIPELINE_STATUSES.reduce(
    (sum, status) => sum + (statusCounts[status.id] ?? 0),
    0
  );

  const primaryStats = [
    {
      label: 'Total revenue',
      value: formatMoney(stats.totalRevenue),
      hint: 'From non-cancelled orders',
      icon: CircleDollarSign,
      iconClass: 'bg-forest-900 text-sun-300',
      accent: 'from-forest-50/90',
    },
    {
      label: 'Gross profit',
      value: formatMoney(stats.totalProfit),
      hint: `${margin.toFixed(1)}% margin on sales`,
      icon: TrendingUp,
      iconClass: 'bg-clay-100 text-clay-700',
      accent: 'from-clay-50/90',
    },
    {
      label: 'Orders',
      value: String(stats.totalOrders),
      hint: `${stats.unitsSold} units sold in total`,
      icon: ReceiptText,
      iconClass: 'bg-sun-100 text-amber-800',
      accent: 'from-sun-100/60',
    },
    {
      label: 'Pending orders',
      value: String(stats.pendingOrders),
      hint: 'Not yet delivered or cancelled',
      icon: Clock,
      iconClass: 'bg-sky-50 text-sky-700',
      accent: 'from-sky-50/80',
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
      title: `Low-stock products (${lowStockThreshold} or fewer left)`,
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
              className={`relative overflow-hidden rounded-[1.75rem] border border-forest-900/8 bg-gradient-to-br ${item.accent} via-white/80 to-white/70 p-5 shadow-card`}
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

      {/* Sales chart + side cards */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <SalesChart sales={sales} range={range} onRangeChange={setRange} />

        <div className="flex flex-col gap-6">
          <Card className="flex flex-col">
            <CardHeading
              icon={Workflow}
              title="Order pipeline"
              subtitle="Every order in the store by status"
              action={
                <span className="shrink-0 rounded-full bg-forest-100 px-3 py-1 text-[11px] font-extrabold tabular-nums text-forest-700">
                  {pipelineTotal} total
                </span>
              }
            />

            {pipelineTotal === 0 ? (
              <div className="mt-5 rounded-2xl bg-forest-50 px-5 py-8 text-center">
                <p className="text-sm font-bold text-forest-950">No orders in the pipeline.</p>
                <p className="mt-1 text-xs leading-5 text-forest-600">
                  New orders will appear here as soon as shoppers check out.
                </p>
              </div>
            ) : (
              <ul className="mt-5 space-y-3.5">
                {PIPELINE_STATUSES.map((status) => {
                  const count = statusCounts[status.id] ?? 0;
                  const percent = pipelineTotal > 0 ? Math.round((count / pipelineTotal) * 100) : 0;
                  return (
                    <li key={status.id}>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-bold text-forest-800">{statusLabel(status.id)}</span>
                        <span className="font-extrabold tabular-nums text-forest-950">
                          {count}
                          <span className="ml-1 font-semibold text-forest-500">{percent}%</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-forest-900/8">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${status.bar}`}
                          style={{ width: `${count > 0 ? Math.max(percent, 4) : 0}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-full border border-forest-900/12 bg-white px-4 py-2.5 text-xs font-bold text-forest-800 transition hover:bg-forest-50"
            >
              {readOnly ? 'View orders' : 'Manage orders'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Card>

          <Card className="flex flex-1 flex-col">
            <CardHeading
              icon={TriangleAlert}
              tone="clay"
              title="Low stock"
              subtitle={`${lowStockThreshold} or fewer left on the shelf`}
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-forest-900/12 bg-white px-3 py-1.5 text-[11px] font-bold text-forest-800 transition hover:bg-forest-50"
                >
                  {readOnly ? 'View' : 'Manage'}
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              }
            />

            {lowStock.length === 0 ? (
              <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-2xl bg-forest-50 px-5 py-8 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
                  <PackageSearch className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold text-forest-950">Everything is well stocked.</p>
                <p className="mt-1 text-xs leading-5 text-forest-600">
                  Products show up here as soon as their stock drops to {lowStockThreshold} or fewer.
                </p>
              </div>
            ) : (
              <ul className="mt-4 flex-1 divide-y divide-forest-900/8">
                {lowStock.map((product) => (
                  <li key={product.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="h-11 w-11 shrink-0 rounded-xl"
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

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-sun-100/70 px-3.5 py-3 text-[11px] leading-5 text-forest-800">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay-600" aria-hidden="true" />
              <p>
                {readOnly
                  ? `Sample low-stock alerts mean ${lowStockThreshold} or fewer left. Demo data only — restocking actions are disabled here.`
                  : `Low stock means ${lowStockThreshold} or fewer left on the shelf. Restock popular pieces from the Products tab before they sell out.`}
              </p>
            </div>
          </Card>
        </div>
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
