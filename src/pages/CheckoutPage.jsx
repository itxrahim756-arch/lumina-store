import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CreditCard,
  Info,
  Loader2,
  Landmark,
  LockKeyhole,
  ShoppingBag,
  Smartphone,
} from 'lucide-react';
import LoginGate from '../components/LoginGate.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { api } from '../lib/api.js';
import { shippingFor } from '../lib/cart.js';
import { formatMoney, isEmail } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const PAYMENT_OPTIONS = [
  {
    value: 'card',
    label: 'Credit / debit card',
    description: 'Simulated approval. No card details needed.',
    icon: CreditCard,
  },
  {
    value: 'upi',
    label: 'UPI',
    description: 'Pay from your UPI app (simulated).',
    icon: Smartphone,
  },
  {
    value: 'netbanking',
    label: 'Net banking',
    description: 'Pick your bank at payment (simulated).',
    icon: Landmark,
  },
  {
    value: 'cod',
    label: 'Cash on delivery',
    description: 'Pay in cash when your order arrives.',
    icon: Banknote,
  },
];

const FIELD_IDS = {
  name: 'checkout-name',
  email: 'checkout-email',
  line1: 'checkout-line1',
  line2: 'checkout-line2',
  city: 'checkout-city',
  state: 'checkout-state',
  postalCode: 'checkout-postal-code',
  country: 'checkout-country',
  phone: 'checkout-phone',
};

const INITIAL_FORM = {
  name: '',
  email: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'United States',
  phone: '',
  paymentMethod: 'card',
};

function validateCheckout(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Please enter your full name.';
  if (!isEmail(form.email)) errors.email = 'Please enter a valid email address.';
  if (!form.line1.trim()) errors.line1 = 'Street address is required.';
  if (!form.city.trim()) errors.city = 'City is required.';
  if (!form.state.trim()) errors.state = 'State / region is required.';
  if (!form.postalCode.trim()) errors.postalCode = 'Postal code is required.';
  if (!form.country.trim()) errors.country = 'Country is required.';
  const phone = form.phone.trim();
  const digits = phone.replace(/\D/g, '');
  if (
    !phone ||
    !/^[+\d][\d\s().-]*$/.test(phone) ||
    digits.length < 7 ||
    digits.length > 15
  ) {
    errors.phone = 'Enter a valid phone number (7–15 digits).';
  }
  if (!PAYMENT_OPTIONS.some((option) => option.value === form.paymentMethod)) {
    errors.paymentMethod = 'Please choose a payment method.';
  }
  return errors;
}

function Field({ id, label, error, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-forest-800">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-semibold text-clay-700">
          {error}
        </p>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  const { user, openLogin } = useAuth();
  const { items, subtotal, clearCart, setOpen: setCartOpen } = useCart();
  const { settings } = useSettings();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const promptedRef = useRef(false);

  useEffect(() => {
    if (!user && items.length > 0 && !promptedRef.current) {
      promptedRef.current = true;
      openLogin();
    }
  }, [user, items.length, openLogin]);

  useEffect(() => {
    if (!user) return;
    setForm((previous) => ({ ...previous, name: user.name, email: user.email }));
  }, [user]);

  const shipping = useMemo(
    () =>
      shippingFor(subtotal, {
        threshold: settings.freeShippingThreshold,
        fee: settings.shippingFee,
      }),
    [subtotal, settings.freeShippingThreshold, settings.shippingFee]
  );
  const total = useMemo(() => Math.round((subtotal + shipping) * 100) / 100, [subtotal, shipping]);

  const setField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateCheckout(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast('Please check the highlighted fields.', 'error');
      const firstField = Object.keys(FIELD_IDS).find((field) => nextErrors[field]);
      if (firstField) {
        const element = document.getElementById(FIELD_IDS[firstField]);
        element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element?.focus({ preventScroll: true });
      }
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const data = await api.post('/orders', {
        customer: { name: form.name.trim(), email: form.email.trim() },
        address: {
          line1: form.line1.trim(),
          line2: form.line2.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          postalCode: form.postalCode.trim(),
          country: form.country.trim(),
          phone: form.phone.trim(),
        },
        paymentMethod: form.paymentMethod,
        items: items.map((item) => ({ productId: item.id, quantity: item.quantity })),
      });
      clearCart();
      toast(`Order ${data.order.code} placed successfully!`);
      navigate(`/orders/${data.order.id}?placed=1`);
    } catch (error) {
      setSubmitError(error.message);
      toast(error.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6 lg:py-24">
        <div className="rounded-[2.5rem] border border-forest-900/8 bg-white/70 px-6 py-14 text-center shadow-card sm:px-12">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.75rem] bg-forest-100 text-forest-600">
            <ShoppingBag className="h-8 w-8" aria-hidden="true" />
          </span>
          <p className="mt-7 text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
            Checkout
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold text-forest-950 sm:text-4xl">
            Your cart is empty.
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-forest-700/70">
            Add a little something you love, then come back here to tell us where to send it.
          </p>
          <Link
            to="/#shop"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-forest-900 px-6 py-3.5 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800"
          >
            Browse the collection
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginGate
        eyebrow="Checkout"
        title="Sign in to check out."
        description="Your cart is saved and waiting. Tell us your name and email to continue — no password needed."
      />
    );
  }

  const errorProps = (field) => ({
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${FIELD_IDS[field]}-error` : undefined,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <Link
        to="/#shop"
        className="inline-flex items-center gap-2 text-sm font-bold text-forest-700 transition hover:text-forest-950"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Keep shopping
      </Link>

      <div className="mt-6 max-w-2xl">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
          Checkout
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-forest-950 sm:text-5xl">
          Almost yours.
        </h1>
        <p className="mt-4 text-base leading-7 text-forest-800/65">
          Tell us where to send your order and how you’d like to pay. This is a demo checkout, so
          no real payment is taken.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start"
      >
        <div className="space-y-6">
          {/* Contact */}
          <section className="rounded-[2rem] border border-forest-900/8 bg-white/70 p-6 shadow-card sm:p-7">
            <div className="flex items-start gap-3.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest-900 font-display text-sm font-bold text-sun-300">
                1
              </span>
              <div>
                <h2 className="font-display text-2xl font-semibold leading-tight text-forest-950">
                  Contact details
                </h2>
                <p className="mt-1 text-sm text-forest-700/65">
                  We’ll match your order to this email so it’s easy to find again.
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field id={FIELD_IDS.name} label="Full name" error={errors.name}>
                <input
                  id={FIELD_IDS.name}
                  type="text"
                  autoComplete="name"
                  value={form.name}
                  onChange={(event) => setField('name', event.target.value)}
                  placeholder="Alex Morgan"
                  className="field-input"
                  {...errorProps('name')}
                />
              </Field>
              <Field id={FIELD_IDS.email} label="Email address" error={errors.email}>
                <input
                  id={FIELD_IDS.email}
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => setField('email', event.target.value)}
                  placeholder="you@example.com"
                  className="field-input"
                  {...errorProps('email')}
                />
              </Field>
            </div>
          </section>

          {/* Address */}
          <section className="rounded-[2rem] border border-forest-900/8 bg-white/70 p-6 shadow-card sm:p-7">
            <div className="flex items-start gap-3.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest-900 font-display text-sm font-bold text-sun-300">
                2
              </span>
              <div>
                <h2 className="font-display text-2xl font-semibold leading-tight text-forest-950">
                  Delivery address
                </h2>
                <p className="mt-1 text-sm text-forest-700/65">
                  Where should your parcel be delivered?
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field
                id={FIELD_IDS.line1}
                label="Street address"
                error={errors.line1}
                className="sm:col-span-2"
              >
                <input
                  id={FIELD_IDS.line1}
                  type="text"
                  autoComplete="address-line1"
                  value={form.line1}
                  onChange={(event) => setField('line1', event.target.value)}
                  placeholder="House number and street"
                  className="field-input"
                  {...errorProps('line1')}
                />
              </Field>
              <Field
                id={FIELD_IDS.line2}
                label="Apartment, suite, etc. (optional)"
                error={errors.line2}
                className="sm:col-span-2"
              >
                <input
                  id={FIELD_IDS.line2}
                  type="text"
                  autoComplete="address-line2"
                  value={form.line2}
                  onChange={(event) => setField('line2', event.target.value)}
                  placeholder="Apartment, floor, landmark"
                  className="field-input"
                  {...errorProps('line2')}
                />
              </Field>
              <Field id={FIELD_IDS.city} label="City" error={errors.city}>
                <input
                  id={FIELD_IDS.city}
                  type="text"
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={(event) => setField('city', event.target.value)}
                  placeholder="Brooklyn"
                  className="field-input"
                  {...errorProps('city')}
                />
              </Field>
              <Field id={FIELD_IDS.state} label="State / region" error={errors.state}>
                <input
                  id={FIELD_IDS.state}
                  type="text"
                  autoComplete="address-level1"
                  value={form.state}
                  onChange={(event) => setField('state', event.target.value)}
                  placeholder="NY"
                  className="field-input"
                  {...errorProps('state')}
                />
              </Field>
              <Field id={FIELD_IDS.postalCode} label="Postal code" error={errors.postalCode}>
                <input
                  id={FIELD_IDS.postalCode}
                  type="text"
                  autoComplete="postal-code"
                  value={form.postalCode}
                  onChange={(event) => setField('postalCode', event.target.value)}
                  placeholder="11201"
                  className="field-input"
                  {...errorProps('postalCode')}
                />
              </Field>
              <Field id={FIELD_IDS.country} label="Country" error={errors.country}>
                <input
                  id={FIELD_IDS.country}
                  type="text"
                  autoComplete="country-name"
                  value={form.country}
                  onChange={(event) => setField('country', event.target.value)}
                  placeholder="United States"
                  className="field-input"
                  {...errorProps('country')}
                />
              </Field>
              <Field
                id={FIELD_IDS.phone}
                label="Phone number"
                error={errors.phone}
                className="sm:col-span-2"
              >
                <input
                  id={FIELD_IDS.phone}
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(event) => setField('phone', event.target.value)}
                  placeholder="+1 555 010 2222"
                  className="field-input"
                  {...errorProps('phone')}
                />
              </Field>
            </div>
          </section>

          {/* Payment */}
          <section className="rounded-[2rem] border border-forest-900/8 bg-white/70 p-6 shadow-card sm:p-7">
            <div className="flex items-start gap-3.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest-900 font-display text-sm font-bold text-sun-300">
                3
              </span>
              <div>
                <h2 className="font-display text-2xl font-semibold leading-tight text-forest-950">
                  Payment method
                </h2>
                <p className="mt-1 text-sm text-forest-700/65">
                  Choose how you’d like to pay for your order.
                </p>
              </div>
            </div>

            <div
              className="mt-6 grid gap-3 sm:grid-cols-2"
              role="radiogroup"
              aria-label="Payment method"
            >
              {PAYMENT_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = form.paymentMethod === option.value;
                return (
                  <label
                    key={option.value}
                    className={`relative flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                      selected
                        ? 'border-forest-700 bg-forest-50 shadow-[0_0_0_3px_rgb(36_80_63_/_0.08)]'
                        : 'border-forest-900/10 bg-white hover:border-forest-900/25'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.value}
                      checked={selected}
                      onChange={(event) => setField('paymentMethod', event.target.value)}
                      className="sr-only"
                    />
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                        selected
                          ? 'bg-forest-900 text-sun-300'
                          : 'bg-forest-50 text-forest-600'
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-forest-950">{option.label}</span>
                      <span className="mt-0.5 block text-xs leading-5 text-forest-700/65">
                        {option.description}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full border transition ${
                        selected
                          ? 'border-forest-800 bg-forest-800 text-cream-50'
                          : 'border-forest-900/20 bg-white text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.paymentMethod && (
              <p className="mt-2 text-xs font-semibold text-clay-700">{errors.paymentMethod}</p>
            )}

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-sun-100/80 px-4 py-3 text-xs leading-5 text-forest-800">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-clay-600" aria-hidden="true" />
              <p>
                <span className="font-bold">Demo payments only.</span> No card numbers, UPI IDs or
                bank details are collected, stored or charged. Card, UPI and net banking orders are
                marked as paid for the demo; cash on delivery stays pending.
              </p>
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-28">
          <div className="rounded-[2rem] bg-forest-900 p-6 text-cream-50 shadow-lift sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold">Order summary</h2>
              <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-cream-100">
                {items.length} {items.length === 1 ? 'line' : 'lines'}
              </span>
            </div>

            <ul className="mt-5 max-h-72 space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-14 w-14 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-bold leading-snug">{item.name}</p>
                    <p className="mt-0.5 text-xs text-cream-100/60">
                      {item.quantity} × {formatMoney(item.price)}
                    </p>
                  </div>
                  <span className="text-sm font-bold tabular-nums">
                    {formatMoney(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-sm">
              <div className="flex items-center justify-between text-cream-100/75">
                <span>Subtotal</span>
                <span className="font-bold text-cream-50">{formatMoney(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-cream-100/75">
                <span>Shipping</span>
                <span className="font-bold text-sun-300">
                  {shipping === 0 ? 'Free' : formatMoney(shipping)}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-white/10 pt-3">
                <span className="font-bold">Total</span>
                <span className="font-display text-3xl font-semibold">{formatMoney(total)}</span>
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-2xl border border-red-300/30 bg-red-500/15 px-3.5 py-3 text-xs font-semibold leading-5 text-red-50"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-sun-300 px-5 py-3.5 text-sm font-extrabold text-forest-950 transition hover:bg-sun-200 disabled:cursor-wait disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Placing your order…
                </>
              ) : (
                <>
                  Place order · {formatMoney(total)}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="mt-3 w-full rounded-full py-2 text-center text-xs font-bold text-cream-100/75 underline decoration-white/25 underline-offset-4 transition hover:text-sun-300"
            >
              Review or edit your cart
            </button>

            <p className="mt-4 flex items-start justify-center gap-2 text-center text-[11px] leading-5 text-cream-100/55">
              <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Demo checkout — no real payment is processed and no money moves.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
