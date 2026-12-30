import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Info,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import ProductCard from '../components/ProductCard.jsx';
import ProductImage from '../components/ProductImage.jsx';
import QuantityStepper from '../components/QuantityStepper.jsx';
import { api } from '../lib/api.js';
import { formatMoney } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { requireAuth } = useAuth();
  const { addItem, setOpen: setCartOpen } = useCart();
  const { toast } = useToast();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setError('');
    setProduct(null);
    setQuantity(1);

    Promise.all([api.get(`/products/${id}`), api.get('/products')])
      .then(([single, all]) => {
        if (cancelled) return;
        const current = single.product;
        const sameCategory = all.products.filter(
          (item) => item.id !== current.id && item.category === current.category
        );
        const others = all.products.filter(
          (item) => item.id !== current.id && item.category !== current.category
        );
        setProduct(current);
        setRelated([...sameCategory, ...others].slice(0, 4));
        setQuantity(1);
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
  }, [id, reloadKey]);

  const addProduct = (item, amount, { openCart = true } = {}) => {
    if (!item || item.quantity <= 0) return;
    requireAuth(() => {
      addItem(item, amount);
      toast(`${item.name} added to your cart`);
      if (openCart) setCartOpen(true);
    });
  };

  const handleAdd = () => addProduct(product, quantity);

  const handleBuyNow = () => {
    if (!product || product.quantity <= 0) return;
    requireAuth(() => {
      addItem(product, quantity);
      setCartOpen(false);
      toast(`${product.name} added — let’s get you checked out`);
      navigate('/checkout');
    });
  };

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-4 w-40 animate-pulse rounded-full bg-forest-100" />
        <div className="mt-8 grid animate-pulse gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="aspect-square rounded-[2.5rem] bg-forest-100/70" />
          <div className="flex flex-col justify-center">
            <div className="h-6 w-28 rounded-full bg-forest-100" />
            <div className="mt-5 h-12 w-4/5 rounded-2xl bg-forest-100" />
            <div className="mt-3 h-12 w-3/5 rounded-2xl bg-forest-100" />
            <div className="mt-6 h-8 w-32 rounded-full bg-forest-100" />
            <div className="mt-7 space-y-3">
              <div className="h-4 w-full rounded-full bg-forest-100/70" />
              <div className="h-4 w-full rounded-full bg-forest-100/70" />
              <div className="h-4 w-2/3 rounded-full bg-forest-100/70" />
            </div>
            <div className="mt-10 h-12 w-full rounded-full bg-forest-100" />
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error' || !product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.75rem] bg-clay-100 text-clay-600">
          <ShoppingBag className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-6 font-display text-3xl font-semibold text-forest-950 sm:text-4xl">
          We couldn’t find that piece.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-forest-700/70">
          {error || 'It may have been moved or is no longer in the collection.'}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/#shop"
            className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-sm font-bold text-cream-50 transition hover:bg-forest-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to the collection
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

  const soldOut = product.quantity <= 0;
  const lowStock = !soldOut && product.quantity <= 5;
  const maxQuantity = Math.max(1, Math.min(product.quantity, 99));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <Link
        to="/#shop"
        className="inline-flex items-center gap-2 text-sm font-bold text-forest-700 transition hover:text-forest-950"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to the collection
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <div className="relative aspect-square overflow-hidden rounded-[2.5rem] bg-forest-50 shadow-card">
            <ProductImage
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full"
              loading="eager"
            />
            <span className="absolute left-5 top-5 rounded-full bg-cream-50/95 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-forest-800 shadow-sm backdrop-blur">
              {product.category}
            </span>
            {lowStock && (
              <span className="absolute right-5 top-5 rounded-full bg-clay-500 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white shadow-sm">
                Only {product.quantity} left
              </span>
            )}
            {soldOut && (
              <span className="absolute right-5 top-5 rounded-full bg-forest-950/90 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-cream-50">
                Sold out
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-forest-900/8 bg-white/65 px-3 py-4 text-center">
              <Truck className="h-5 w-5 text-forest-600" aria-hidden="true" />
              <p className="text-[11px] font-bold leading-tight text-forest-800">
                Free shipping over $75
              </p>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-forest-900/8 bg-white/65 px-3 py-4 text-center">
              <PackageCheck className="h-5 w-5 text-forest-600" aria-hidden="true" />
              <p className="text-[11px] font-bold leading-tight text-forest-800">
                Tracked from placed to delivered
              </p>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-forest-900/8 bg-white/65 px-3 py-4 text-center">
              <Info className="h-5 w-5 text-forest-600" aria-hidden="true" />
              <p className="text-[11px] font-bold leading-tight text-forest-800">
                Demo checkout, no real charge
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-center">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full border border-forest-900/10 bg-white/70 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-forest-700">
              {product.category}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-forest-700">
              <span
                className={`h-2 w-2 rounded-full ${
                  soldOut ? 'bg-red-500' : lowStock ? 'bg-clay-500' : 'bg-forest-500'
                }`}
                aria-hidden="true"
              />
              {soldOut
                ? 'Currently sold out'
                : lowStock
                  ? `Low stock — only ${product.quantity} left`
                  : 'In stock and ready to ship'}
            </span>
          </div>

          <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-forest-950 sm:text-5xl">
            {product.name}
          </h1>

          <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-1">
            <span className="font-display text-4xl font-semibold text-forest-950">
              {formatMoney(product.salePrice)}
            </span>
            <span className="pb-1.5 text-xs font-semibold text-forest-600">
              Free shipping on orders over $75
            </span>
          </div>

          <p className="mt-6 text-base leading-8 text-forest-800/75">{product.description}</p>

          <div className="my-7 h-px bg-forest-900/10" />

          {soldOut ? (
            <div className="rounded-2xl border border-clay-200 bg-clay-50 px-4 py-3 text-sm font-semibold text-clay-700">
              This piece is taking a little break. Check back soon — good things return.
            </div>
          ) : lowStock ? (
            <div className="rounded-2xl border border-sun-200 bg-sun-100/80 px-4 py-3 text-sm font-semibold text-amber-900">
              Only {product.quantity} left in stock — a popular pick, so don’t wait too long.
            </div>
          ) : (
            <div className="rounded-2xl border border-forest-200 bg-forest-50 px-4 py-3 text-sm font-semibold text-forest-800">
              In stock and ready to ship. {product.quantity} available right now.
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <QuantityStepper
              value={quantity}
              onChange={setQuantity}
              min={1}
              max={maxQuantity}
              label="Quantity"
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={soldOut}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-forest-900 px-6 py-3.5 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800 disabled:cursor-not-allowed disabled:bg-forest-900/35"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {soldOut ? 'Sold out' : 'Add to cart'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleBuyNow}
            disabled={soldOut}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full border border-forest-900/20 bg-white/70 px-6 py-3.5 text-sm font-bold text-forest-900 transition hover:border-forest-900/40 hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            Buy it now
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-forest-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Lumina is a demo store. Checkout and payments are simulated — no real money moves and
            no password is required.
          </p>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20 lg:mt-28">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
                Keep wandering
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
                You might also like.
              </h2>
            </div>
            <Link
              to="/#shop"
              className="inline-flex items-center gap-2 text-sm font-bold text-forest-700 transition hover:text-forest-950"
            >
              See the whole collection
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onAdd={(entry) => addProduct(entry, 1)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
