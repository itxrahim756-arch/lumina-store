import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import ProductImage from './ProductImage.jsx';
import { formatMoney } from '../lib/format.js';

export default function ProductCard({ product, onAdd }) {
  const soldOut = product.quantity <= 0;
  const lowStock = !soldOut && product.quantity <= 5;

  return (
    <article className="group flex h-full flex-col">
      <div className="relative overflow-hidden rounded-[1.75rem] bg-forest-50">
        <Link
          to={`/product/${product.id}`}
          aria-label={`View ${product.name}`}
          className="block aspect-[4/5]"
        >
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full"
            imageClassName="transition duration-700 ease-out group-hover:scale-[1.05]"
          />
        </Link>

        {soldOut && (
          <span className="absolute left-3 top-3 rounded-full bg-forest-950/90 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-cream-50 backdrop-blur">
            Sold out
          </span>
        )}
        {lowStock && (
          <span className="absolute left-3 top-3 rounded-full bg-clay-500 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-white shadow-sm">
            Only {product.quantity} left
          </span>
        )}

        {!soldOut && (
          <button
            type="button"
            onClick={() => onAdd(product)}
            aria-label={`Add ${product.name} to cart`}
            title="Add to cart"
            className="absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full bg-cream-50 text-forest-900 shadow-card transition duration-300 hover:bg-forest-900 hover:text-cream-50"
          >
            <Plus className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-4">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-forest-500">
          {product.category}
        </p>
        <h3 className="mt-1.5 font-display text-xl font-semibold leading-tight text-forest-950">
          <Link
            to={`/product/${product.id}`}
            className="transition hover:text-forest-600"
          >
            {product.name}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-forest-700/65">
          {product.description}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <span className="font-display text-xl font-semibold text-forest-950">
            {formatMoney(product.salePrice)}
          </span>
          <button
            type="button"
            onClick={() => onAdd(product)}
            disabled={soldOut}
            className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/15 bg-white/70 px-4 py-2 text-xs font-bold text-forest-900 transition hover:border-forest-900 hover:bg-forest-900 hover:text-cream-50 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-forest-900/15 disabled:hover:bg-white/70 disabled:hover:text-forest-900"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {soldOut ? 'Sold out' : 'Add to cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
