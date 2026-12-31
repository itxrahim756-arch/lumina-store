import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ShoppingBag, Sparkles, Trash2, Truck, X } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { shippingFor } from '../lib/cart.js';
import { formatMoney } from '../lib/format.js';
import { useEscapeKey, useLockBodyScroll } from '../lib/hooks.js';
import ProductImage from './ProductImage.jsx';
import QuantityStepper from './QuantityStepper.jsx';

export default function CartDrawer() {
  const { items, open, setOpen, count, subtotal, setQuantity, removeItem } = useCart();
  const { settings } = useSettings();
  const location = useLocation();
  const navigate = useNavigate();

  useLockBodyScroll(open);
  useEscapeKey(open, () => setOpen(false));

  if (!open) return null;

  const close = () => setOpen(false);
  const threshold = Number(settings.freeShippingThreshold) || 0;
  const remaining = Math.max(0, threshold - subtotal);
  const progress =
    threshold > 0 ? Math.min(100, Math.round((subtotal / threshold) * 100)) : 100;
  const shipping = shippingFor(subtotal, {
    threshold,
    fee: settings.shippingFee,
  });

  const goShop = () => {
    setOpen(false);
    if (location.pathname === '/') {
      window.setTimeout(() => {
        document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      navigate('/#shop');
    }
  };

  return (
    <div className="fixed inset-0 z-[65] flex justify-end">
      <button
        type="button"
        aria-label="Close cart"
        onClick={close}
        className="fade-enter absolute inset-0 bg-forest-950/50 backdrop-blur-sm"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        className="drawer-enter relative flex h-full w-full max-w-md flex-col bg-cream-50 shadow-lift"
      >
        <div className="flex items-center justify-between border-b border-forest-900/10 px-5 py-5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-forest-900 text-sun-300">
              <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-semibold leading-none text-forest-950">
                Your cart
              </h2>
              <p className="mt-1 text-xs font-semibold text-forest-600">
                {count} {count === 1 ? 'item' : 'items'} tucked inside
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close cart"
            className="grid h-10 w-10 place-items-center rounded-full border border-forest-900/10 bg-white/70 text-forest-800 transition hover:bg-forest-100"
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="grid h-20 w-20 place-items-center rounded-[1.75rem] bg-forest-100 text-forest-600">
              <ShoppingBag className="h-8 w-8" aria-hidden="true" />
            </span>
            <h3 className="mt-6 font-display text-2xl font-semibold text-forest-950">
              Your cart is feeling light.
            </h3>
            <p className="mt-2 max-w-xs text-sm leading-6 text-forest-700/70">
              A few small, lovely things could fix that. Have a wander through the collection.
            </p>
            <button
              type="button"
              onClick={goShop}
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-sm font-bold text-cream-50 transition hover:bg-forest-800"
            >
              Browse the collection
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="flex gap-4 rounded-3xl border border-forest-900/8 bg-white/75 p-3"
                >
                  <Link
                    to={`/product/${item.id}`}
                    onClick={close}
                    className="shrink-0"
                    aria-label={`View ${item.name}`}
                  >
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-24 w-20 rounded-2xl"
                    />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/product/${item.id}`}
                        onClick={close}
                        className="line-clamp-2 font-display text-lg font-semibold leading-snug text-forest-950 transition hover:text-forest-600"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name} from cart`}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-forest-500 transition hover:bg-clay-100 hover:text-clay-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-forest-600">
                      {formatMoney(item.price)} each
                    </p>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                      <QuantityStepper
                        value={item.quantity}
                        onChange={(quantity) => setQuantity(item.id, quantity)}
                        min={1}
                        max={item.stock}
                        label={`${item.name} quantity`}
                        compact
                      />
                      <p className="text-sm font-extrabold text-forest-950">
                        {formatMoney(item.price * item.quantity)}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div className="border-t border-forest-900/10 bg-white/55 px-5 py-5 sm:px-6">
              <div className="rounded-2xl bg-forest-50 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-bold text-forest-800">
                  {remaining > 0 ? (
                    <Truck className="h-4 w-4 shrink-0 text-forest-600" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4 shrink-0 text-clay-600" aria-hidden="true" />
                  )}
                  <span>
                    {remaining > 0
                      ? `Add ${formatMoney(remaining)} more for free shipping`
                      : 'You’ve unlocked free shipping!'}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-forest-900/10">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      remaining > 0 ? 'bg-forest-500' : 'bg-clay-500'
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex items-center justify-between text-forest-700">
                  <dt>Subtotal</dt>
                  <dd className="font-bold text-forest-950">{formatMoney(subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between text-forest-700">
                  <dt>Shipping estimate</dt>
                  <dd className="font-bold text-forest-950">
                    {shipping === 0 ? 'Free' : formatMoney(shipping)}
                  </dd>
                </div>
              </dl>

              <Link
                to="/checkout"
                onClick={close}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-900 px-5 py-3.5 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800"
              >
                Proceed to checkout
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <p className="mt-2.5 text-center text-[11px] font-medium text-forest-600/75">
                Shipping is finalized at checkout. Demo store — no real charges.
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
