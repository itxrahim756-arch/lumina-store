import { useEffect, useState } from 'react';
import { BarChart3, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { formatMoney } from '../../lib/format.js';

export const SALES_RANGES = [
  { id: '7d', short: '7 days', title: 'Last 7 days' },
  { id: '30d', short: '30 days', title: 'Last 30 days' },
  { id: '1y', short: '1 year', title: 'Last 12 months' },
];

const W = 760;
const H = 300;
const PAD = { top: 22, right: 18, bottom: 42, left: 58 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

function niceCeiling(value) {
  if (!Number.isFinite(value) || value <= 0) return 100;
  const exponent = Math.floor(Math.log10(value));
  const magnitude = 10 ** exponent;
  const fraction = value / magnitude;
  let niceFraction;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  return niceFraction * magnitude;
}

function compactMoney(value) {
  const amount = Number(value) || 0;
  if (amount >= 1000000) return `$${(amount / 1000000).toFixed(amount >= 10000000 ? 0 : 1)}M`;
  if (amount >= 1000) return `$${(amount / 1000).toFixed(amount >= 10000 ? 0 : 1)}k`;
  return `$${Math.round(amount)}`;
}

function deltaFor(current, previous) {
  if (previous <= 0) {
    return current > 0
      ? { text: 'New sales this period', dir: 'up' }
      : { text: 'No sales recorded yet', dir: 'flat' };
  }
  const pct = Math.round(((current - previous) / previous) * 1000) / 10;
  if (pct === 0) return { text: 'Same as previous period', dir: 'flat' };
  return {
    text: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}% vs previous period`,
    dir: pct > 0 ? 'up' : 'down',
  };
}

function DeltaChip({ current, previous }) {
  const delta = deltaFor(current, previous);
  const Icon = delta.dir === 'up' ? TrendingUp : delta.dir === 'down' ? TrendingDown : Minus;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
        delta.dir === 'up'
          ? 'bg-forest-100 text-forest-700'
          : delta.dir === 'down'
            ? 'bg-clay-100 text-clay-700'
            : 'bg-forest-50 text-forest-500'
      }`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {delta.text}
    </span>
  );
}

function linePath(coords, key) {
  return coords
    .map((coord, index) => `${index === 0 ? 'M' : 'L'} ${coord.x.toFixed(2)} ${coord[key].toFixed(2)}`)
    .join(' ');
}

export default function SalesChart({ sales, range, onRangeChange }) {
  const [activeIndex, setActiveIndex] = useState(null);

  useEffect(() => {
    setActiveIndex(null);
  }, [range]);

  const series = sales?.[range] ?? {};
  const points = series.points ?? [];
  const totals = series.totals ?? {
    revenue: 0,
    profit: 0,
    orders: 0,
    unitsSold: 0,
    averageOrderValue: 0,
  };
  const previousTotals = series.previousTotals ?? { revenue: 0, profit: 0, orders: 0 };
  const n = points.length;

  const maxValue = niceCeiling(
    Math.max(1, ...points.map((point) => Math.max(Number(point.revenue) || 0, Number(point.profit) || 0)))
  );
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    value: maxValue * ratio,
    y: PAD.top + PLOT_H - ratio * PLOT_H,
  }));

  const xFor = (index) =>
    n <= 1 ? PAD.left + PLOT_W / 2 : PAD.left + (index / (n - 1)) * PLOT_W;
  const yFor = (value) =>
    PAD.top + PLOT_H - (Math.max(0, Number(value) || 0) / maxValue) * PLOT_H;

  const coords = points.map((point, index) => ({
    x: xFor(index),
    y: yFor(point.revenue),
    profitY: yFor(point.profit),
  }));

  const revenuePath = linePath(coords, 'y');
  const profitPath = linePath(coords, 'profitY');
  const baseline = PAD.top + PLOT_H;
  const areaPath =
    coords.length > 0
      ? `${revenuePath} L ${coords[coords.length - 1].x.toFixed(2)} ${baseline} L ${coords[0].x.toFixed(
          2
        )} ${baseline} Z`
      : '';

  const labelStep = n <= 12 ? 1 : Math.ceil(n / 6);
  const showLabel = (index) =>
    index === 0 || index === n - 1 || index % labelStep === 0;

  const active = activeIndex !== null && activeIndex < n ? points[activeIndex] : null;
  const activeCoord = activeIndex !== null && activeIndex < n ? coords[activeIndex] : null;
  const hasSales = totals.orders > 0;

  const handleMove = (event) => {
    if (n === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const ratio = Math.min(1, Math.max(0, (x - PAD.left) / PLOT_W));
    setActiveIndex(Math.round(ratio * (n - 1)));
  };

  const activeRange = SALES_RANGES.find((item) => item.id === range) ?? SALES_RANGES[0];
  const dotRadius = n > 20 ? 2 : 3.25;

  return (
    <section className="flex h-full min-w-0 flex-col rounded-[1.75rem] border border-forest-900/8 bg-white/80 p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-forest-900 text-sun-300">
            <BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-clay-600">
              Sales analytics
            </p>
            <h2 className="mt-0.5 font-display text-xl font-semibold leading-tight text-forest-950">
              {activeRange.title}
            </h2>
            <p className="mt-1 max-w-md text-xs leading-5 text-forest-600">
              Revenue and profit by {range === '1y' ? 'month' : 'order date'} (UTC). Cancelled
              orders are left out.
            </p>
          </div>
        </div>

        <div
          className="inline-flex w-full shrink-0 gap-1 rounded-full border border-forest-900/10 bg-forest-50/80 p-1 sm:w-fit"
          role="tablist"
          aria-label="Sales chart range"
        >
          {SALES_RANGES.map((option) => {
            const selected = option.id === range;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onRangeChange(option.id)}
                className={`flex-1 whitespace-nowrap rounded-full px-3.5 py-2 text-[11px] font-bold transition sm:flex-none ${
                  selected
                    ? 'bg-forest-900 text-cream-50 shadow-card'
                    : 'text-forest-700 hover:bg-white'
                }`}
              >
                {option.short}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-bold text-forest-700">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-forest-600" aria-hidden="true" />
          Revenue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-clay-400" aria-hidden="true" />
          Profit
        </span>
        <span className="ml-auto text-forest-500">
          Peak {formatMoney(Math.max(0, ...points.map((point) => Number(point.revenue) || 0)))}
        </span>
      </div>

      <div className="relative mt-3">
        {active && activeCoord && (
          <div
            className="pointer-events-none absolute top-1 z-10 w-max max-w-[230px] -translate-x-1/2 rounded-2xl border border-forest-900/10 bg-white/95 px-3.5 py-2.5 text-left shadow-lift backdrop-blur"
            style={{
              left: `${Math.min(86, Math.max(14, (activeCoord.x / W) * 100))}%`,
            }}
            role="status"
          >
            <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-forest-500">
              {active.fullLabel}
            </p>
            <dl className="mt-1.5 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-6">
                <dt className="font-semibold text-forest-600">Revenue</dt>
                <dd className="font-extrabold tabular-nums text-forest-950">
                  {formatMoney(active.revenue)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-6">
                <dt className="font-semibold text-forest-600">Profit</dt>
                <dd className="font-extrabold tabular-nums text-clay-700">
                  {formatMoney(active.profit)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-6">
                <dt className="font-semibold text-forest-600">Orders</dt>
                <dd className="font-extrabold tabular-nums text-forest-950">{active.orders}</dd>
              </div>
            </dl>
          </div>
        )}

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none select-none"
          role="img"
          aria-label={`${activeRange.title}: ${formatMoney(totals.revenue)} revenue from ${
            totals.orders
          } ${totals.orders === 1 ? 'order' : 'orders'}, ${formatMoney(totals.profit)} profit.`}
          onMouseMove={handleMove}
          onMouseLeave={() => setActiveIndex(null)}
        >
          <defs>
            <linearGradient id="sales-revenue-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3d7a61" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#3d7a61" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {ticks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={tick.y}
                y2={tick.y}
                stroke="rgb(25 52 43 / 0.09)"
                strokeDasharray={tick.value === 0 ? undefined : '4 5'}
              />
              <text
                x={PAD.left - 10}
                y={tick.y + 3.5}
                textAnchor="end"
                className="fill-forest-500 text-[10px] font-bold"
              >
                {compactMoney(tick.value)}
              </text>
            </g>
          ))}

          {coords.length > 0 && <path d={areaPath} fill="url(#sales-revenue-fill)" />}

          {coords.length > 1 && (
            <path
              d={revenuePath}
              fill="none"
              stroke="#2c634d"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {coords.length > 1 && (
            <path
              d={profitPath}
              fill="none"
              stroke="#e8875d"
              strokeWidth="2.25"
              strokeDasharray="6 5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {activeCoord && (
            <line
              x1={activeCoord.x}
              x2={activeCoord.x}
              y1={PAD.top}
              y2={baseline}
              stroke="rgb(25 52 43 / 0.22)"
              strokeDasharray="3 4"
            />
          )}

          {coords.map((coord, index) => {
            const isActive = index === activeIndex;
            const point = points[index];
            return (
              <g key={point.key}>
                {(n <= 12 || isActive) && (
                  <>
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r={isActive ? dotRadius + 1.75 : dotRadius}
                      fill="#2c634d"
                      stroke="#fbf8f2"
                      strokeWidth="1.5"
                    />
                    {range !== '1y' && (
                      <circle
                        cx={coord.x}
                        cy={coord.profitY}
                        r={isActive ? dotRadius + 1.25 : dotRadius - 0.75}
                        fill="#e8875d"
                        stroke="#fbf8f2"
                        strokeWidth="1.25"
                      />
                    )}
                  </>
                )}
                {showLabel(index) && (
                  <text
                    x={coord.x}
                    y={H - 14}
                    textAnchor={index === 0 ? 'start' : index === n - 1 ? 'end' : 'middle'}
                    className={`text-[10px] font-extrabold ${
                      isActive ? 'fill-forest-950' : 'fill-forest-600'
                    }`}
                  >
                    {point.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {!hasSales && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-6">
            <p className="rounded-full border border-forest-900/10 bg-white/90 px-4 py-2 text-xs font-bold text-forest-700 shadow-card">
              No sales in this period yet.
            </p>
          </div>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-forest-900/8 pt-4 sm:grid-cols-4">
        {[
          {
            label: 'Revenue',
            value: formatMoney(totals.revenue),
            chip: <DeltaChip current={totals.revenue} previous={previousTotals.revenue} />,
          },
          {
            label: 'Profit',
            value: formatMoney(totals.profit),
            chip: <DeltaChip current={totals.profit} previous={previousTotals.profit} />,
          },
          {
            label: 'Orders',
            value: String(totals.orders ?? 0),
            chip: <DeltaChip current={totals.orders} previous={previousTotals.orders} />,
          },
          {
            label: 'Avg. order',
            value: formatMoney(totals.averageOrderValue),
            chip: (
              <span className="inline-flex items-center gap-1 rounded-full bg-forest-50 px-2 py-0.5 text-[10px] font-extrabold text-forest-600">
                {totals.unitsSold ?? 0} {(totals.unitsSold ?? 0) === 1 ? 'unit' : 'units'} sold
              </span>
            ),
          },
        ].map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
              {item.label}
            </dt>
            <dd className="mt-1 font-display text-xl font-semibold leading-none text-forest-950">
              {item.value}
            </dd>
            <div className="mt-2">{item.chip}</div>
          </div>
        ))}
      </dl>

      <table className="sr-only">
        <caption>{activeRange.title} sales data</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Revenue</th>
            <th scope="col">Profit</th>
            <th scope="col">Orders</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.key}>
              <th scope="row">{point.fullLabel}</th>
              <td>{formatMoney(point.revenue)}</td>
              <td>{formatMoney(point.profit)}</td>
              <td>{point.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
