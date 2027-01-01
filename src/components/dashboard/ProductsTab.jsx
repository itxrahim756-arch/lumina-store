import { useMemo, useState } from 'react';
import {
  Download,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react';
import ProductImage from '../ProductImage.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { api } from '../../lib/api.js';
import { downloadCsv, timestampForFilename } from '../../lib/csv.js';
import { formatMoney } from '../../lib/format.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

function marginFor(product) {
  if (!product.salePrice) return 0;
  return Math.round(((product.salePrice - product.costPrice) / product.salePrice) * 1000) / 10;
}

export default function ProductsTab({
  products,
  loading,
  onAdd,
  onEdit,
  onRefresh,
  readOnly = false,
  lowStockThresholdOverride,
}) {
  const { toast } = useToast();
  const { settings } = useSettings();
  const lowStockThreshold = lowStockThresholdOverride ?? settings.lowStockThreshold ?? 5;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const categories = useMemo(() => {
    const seen = [];
    for (const product of products) {
      if (!seen.includes(product.category)) seen.push(product.category);
    }
    return ['All', ...seen.sort((a, b) => a.localeCompare(b))];
  }, [products]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = category === 'All' || product.category === category;
      const matchesStock = !lowStockOnly || product.quantity <= lowStockThreshold;
      const haystack = `${product.name} ${product.category} ${product.description}`.toLowerCase();
      return matchesCategory && matchesStock && (!search || haystack.includes(search));
    });
  }, [products, query, category, lowStockOnly, lowStockThreshold]);

  const lowStockCount = useMemo(
    () => products.filter((product) => product.quantity <= lowStockThreshold).length,
    [products, lowStockThreshold]
  );

  const totalStockValue = useMemo(
    () => products.reduce((sum, product) => sum + product.costPrice * product.quantity, 0),
    [products]
  );

  const filtersActive = query.trim() !== '' || category !== 'All' || lowStockOnly;

  const exportCsv = () => {
    if (filtered.length === 0) return;
    const rows = [
      [
        'Product ID',
        'Name',
        'Category',
        'Description',
        'Cost price (USD)',
        'Sale price (USD)',
        'Margin %',
        'Stock',
        'Stock status',
        'Created at',
        'Updated at',
      ],
      ...filtered.map((product) => [
        product.id,
        product.name,
        product.category,
        product.description,
        product.costPrice,
        product.salePrice,
        marginFor(product),
        product.quantity,
        product.quantity <= 0
          ? 'Sold out'
          : product.quantity <= lowStockThreshold
            ? 'Low stock'
            : 'In stock',
        product.createdAt,
        product.updatedAt,
      ]),
    ];
    downloadCsv(`products-${timestampForFilename()}.csv`, rows);
    toast(`Exported ${filtered.length} ${filtered.length === 1 ? 'product' : 'products'} to CSV`);
  };

  const confirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await api.del(`/products/${pendingDelete.id}`);
      toast(`${pendingDelete.name} deleted`);
      setPendingDelete(null);
      onRefresh();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 rounded-[1.75rem] border border-forest-900/8 bg-white/75 p-5 shadow-card sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold leading-tight text-forest-950">
            Product catalogue
          </h2>
          <p className="mt-1 text-sm text-forest-700/70">
            {products.length} {products.length === 1 ? 'product' : 'products'} in the store ·{' '}
            {formatMoney(totalStockValue)} tied up in stock at cost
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
            Refresh
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-2.5 text-xs font-bold text-cream-50 shadow-card transition hover:bg-forest-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add product
            </button>
          )}
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-forest-900/8 bg-white/75 shadow-card">
        <div className="flex flex-col gap-4 border-b border-forest-900/8 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-0.5" role="group" aria-label="Filter products by category">
              {categories.map((item) => {
                const active = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    aria-pressed={active}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? 'bg-forest-900 text-cream-50'
                        : 'border border-forest-900/12 bg-white text-forest-800 hover:border-forest-900/30'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setLowStockOnly((value) => !value)}
              aria-pressed={lowStockOnly}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                lowStockOnly
                  ? 'bg-clay-600 text-white'
                  : 'border border-clay-200 bg-clay-50 text-clay-700 hover:border-clay-400'
              }`}
            >
              <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Low stock
              <span className="tabular-nums opacity-80">{lowStockCount}</span>
            </button>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <label htmlFor="dashboard-product-search" className="sr-only">
              Search products
            </label>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-500"
              aria-hidden="true"
            />
            <input
              id="dashboard-product-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products…"
              className="field-input py-2.5 pl-11 pr-9 text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear product search"
                className="absolute right-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-forest-500 transition hover:bg-forest-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {loading && products.length === 0 ? (
          <div className="animate-pulse space-y-4 p-6">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-2xl bg-forest-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 rounded-full bg-forest-100" />
                  <div className="h-3 w-1/5 rounded-full bg-forest-100/70" />
                </div>
                <div className="h-8 w-24 rounded-full bg-forest-100" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-forest-100 text-forest-600">
              <Package className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-5 font-display text-2xl font-semibold text-forest-950">
              {products.length === 0 ? 'The shelves are empty.' : 'No products match that view.'}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-forest-700/70">
              {products.length === 0
                ? readOnly
                  ? 'No sample products are available in this demo.'
                  : 'Add your first product and it will appear on the storefront right away.'
                : 'Try a different search or category, or clear the filters to see everything.'}
            </p>
            {products.length === 0 ? (
              !readOnly && (
                <button
                  type="button"
                  onClick={onAdd}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-sm font-bold text-cream-50 transition hover:bg-forest-800"
                >
                  <PackagePlus className="h-4 w-4" aria-hidden="true" />
                  Add your first product
                </button>
              )
            ) : (
              filtersActive && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategory('All');
                    setLowStockOnly(false);
                  }}
                  className="mt-6 rounded-full border border-forest-900/15 bg-white px-5 py-2.5 text-sm font-bold text-forest-900 transition hover:bg-forest-50"
                >
                  Clear filters
                </button>
              )
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead>
                <tr className="border-b border-forest-900/8 text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
                  <th scope="col" className="px-6 py-3.5">Product</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Cost</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Sale price</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Margin</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Stock</th>
                  {!readOnly && (
                    <th scope="col" className="px-6 py-3.5 text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-forest-900/8">
                {filtered.map((product) => {
                  const margin = marginFor(product);
                  const soldOut = product.quantity <= 0;
                  const low = product.quantity > 0 && product.quantity <= lowStockThreshold;
                  return (
                    <tr key={product.id} className="transition hover:bg-forest-50/60">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3.5">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            className="h-14 w-14 shrink-0 rounded-2xl"
                          />
                          <div className="min-w-0">
                            <p className="max-w-[260px] truncate text-sm font-bold text-forest-950">
                              {product.name}
                            </p>
                            <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-forest-500">
                              {product.category}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-semibold tabular-nums text-forest-700">
                        {formatMoney(product.costPrice)}
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-extrabold tabular-nums text-forest-950">
                        {formatMoney(product.salePrice)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <p
                          className={`text-sm font-extrabold tabular-nums ${
                            margin < 0 ? 'text-red-600' : 'text-forest-700'
                          }`}
                        >
                          {margin.toFixed(1)}%
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-forest-500">
                          {formatMoney(product.salePrice - product.costPrice)} / unit
                        </p>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                            soldOut
                              ? 'bg-forest-950 text-cream-50'
                              : low
                                ? 'bg-clay-100 text-clay-700'
                                : 'bg-forest-100 text-forest-800'
                          }`}
                        >
                          {low && <TriangleAlert className="h-3 w-3" aria-hidden="true" />}
                          {soldOut ? 'Sold out' : `${product.quantity} in stock`}
                        </span>
                      </td>
                      {!readOnly && (
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => onEdit(product)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/15 bg-white px-3.5 py-2 text-xs font-bold text-forest-900 transition hover:bg-forest-100"
                              aria-label={`Edit ${product.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(product)}
                              className="grid h-8 w-8 place-items-center rounded-full border border-transparent text-forest-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                              aria-label={`Delete ${product.name}`}
                              title="Delete product"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <p className="border-t border-forest-900/8 px-6 py-3.5 text-[11px] font-medium text-forest-600">
            Showing {filtered.length} of {products.length}{' '}
            {products.length === 1 ? 'product' : 'products'}. Low stock means {lowStockThreshold} or
            fewer left.
          </p>
        )}
      </section>

      {!readOnly && pendingDelete && (
        <ConfirmDialog
          title={`Delete “${pendingDelete.name}”?`}
          message="This removes the product from the storefront and dashboard for good. Existing orders keep their own snapshot of the item, so order history is not affected."
          confirmLabel={deleting ? 'Deleting…' : 'Delete product'}
          busy={deleting}
          onCancel={() => {
            if (!deleting) setPendingDelete(null);
          }}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
