import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Info,
  Loader2,
  Mail,
  Megaphone,
  PackageSearch,
  RotateCcw,
  Save,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatMoney, formatMoneyShort } from '../../lib/format.js';
import { useBackdropDismiss, useEscapeKey, useLockBodyScroll } from '../../lib/hooks.js';
import { settingsToForm, validateSettingsForm } from '../../lib/settings.js';

function SectionCard({ icon: Icon, title, description, children }) {
  return (
    <section className="rounded-[1.75rem] border border-forest-900/8 bg-white/80 p-5 shadow-card sm:p-6">
      <div className="flex items-start gap-3.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-forest-100 text-forest-700">
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-xl font-semibold leading-tight text-forest-950">
            {title}
          </h2>
          <p className="mt-1 text-xs leading-5 text-forest-600">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({ id, label, error, hint, counter, children }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor={id} className="block text-xs font-bold text-forest-800">
          {label}
        </label>
        {counter !== undefined && (
          <span
            className={`text-[10px] font-semibold tabular-nums ${
              counter > 160 ? 'text-clay-700' : 'text-forest-500'
            }`}
          >
            {counter}/160
          </span>
        )}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-semibold text-clay-700">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[11px] leading-5 text-forest-600/80">{hint}</p>
      ) : null}
    </div>
  );
}

function ResetStoreModal({ busy, onCancel, onConfirm }) {
  const [confirmation, setConfirmation] = useState('');
  const canConfirm = confirmation.trim() === 'DELETE' && !busy;

  useLockBodyScroll(true);
  useEscapeKey(!busy, onCancel);
  const overlayDismiss = useBackdropDismiss(!busy, onCancel);
  const backdropDismiss = useBackdropDismiss(!busy, onCancel);

  return (
    <div
      className="fade-enter fixed inset-0 z-[80] overflow-y-auto bg-forest-950/60 backdrop-blur-sm"
      {...overlayDismiss}
    >
      <div
        className="flex min-h-full items-start justify-center p-4 sm:items-center sm:p-6"
        {...backdropDismiss}
      >
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="reset-store-title"
          className="modal-enter relative my-2 w-full max-w-lg rounded-[2rem] border border-red-200 bg-cream-50 p-6 shadow-lift sm:p-7"
        >
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close reset dialog"
            className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full border border-forest-900/10 bg-white/80 text-forest-800 transition hover:bg-forest-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-100 text-red-700">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>

          <h2
            id="reset-store-title"
            className="mt-4 font-display text-2xl font-semibold leading-tight text-forest-950"
          >
            Delete all store data?
          </h2>
          <p className="mt-2 text-sm leading-6 text-forest-800/75">
            This permanently wipes the store so you can hand it over like a brand-new installation.
            It cannot be undone.
          </p>

          <ul className="mt-4 space-y-2 rounded-2xl border border-red-200/80 bg-red-50/70 px-4 py-3.5 text-xs font-semibold text-red-900">
            <li>• All products and uploaded product images</li>
            <li>• All orders, order items, and tracking timelines</li>
            <li>• All customer details aggregated from orders</li>
            <li>• Custom store settings (reset to defaults) &amp; local shopping cart</li>
            <li>• Future server restarts will stay empty (demo data will not re-seed)</li>
          </ul>

          <p className="mt-3 text-[11px] leading-5 text-forest-600">
            Note: Because this is a demo store with no real authentication, anyone with dashboard
            access can trigger this reset. Your current demo sign-in stays active.
          </p>

          <div className="mt-5">
            <label
              htmlFor="reset-store-confirm-input"
              className="mb-1.5 block text-xs font-bold text-forest-900"
            >
              Type <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-red-700">DELETE</span> to confirm
            </label>
            <input
              id="reset-store-confirm-input"
              type="text"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              disabled={busy}
              className="field-input font-mono uppercase tracking-wider"
            />
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="rounded-full border border-forest-900/15 bg-white px-5 py-3 text-sm font-bold text-forest-900 transition hover:bg-forest-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={!canConfirm}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Deleting all data…
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Yes, delete all data
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SettingsTab({ onSaved }) {
  const { settings, defaults, saveSettings, resetStoreData, loaded } = useSettings();
  const { clearCart } = useCart();
  const { toast } = useToast();
  const [form, setForm] = useState(() => settingsToForm(settings));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (!dirty) setForm(settingsToForm(settings));
  }, [settings, dirty]);

  const setField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setDirty(true);
    setSubmitError('');
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const thresholdNumber = Number(form.freeShippingThreshold);
  const feeNumber = Number(form.shippingFee);
  const lowStockNumber = Number(form.lowStockThreshold);

  const shippingPreview = useMemo(() => {
    if (!Number.isFinite(thresholdNumber) || !Number.isFinite(feeNumber)) {
      return 'Enter a threshold and fee to preview the shipping rule.';
    }
    if (thresholdNumber <= 0) return 'Every order ships free.';
    if (feeNumber <= 0) {
      return `Orders below ${formatMoney(thresholdNumber)} ship free too — no shipping fee is charged.`;
    }
    return `Orders of ${formatMoney(thresholdNumber)} or more ship free. Otherwise a flat ${formatMoney(
      feeNumber
    )} shipping fee is added at checkout.`;
  }, [thresholdNumber, feeNumber]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const result = validateSettingsForm(form);
    if (!result.ok) {
      setErrors(result.errors);
      toast('Please check the highlighted settings fields.', 'error');
      return;
    }
    setSaving(true);
    setSubmitError('');
    try {
      const saved = await saveSettings(result.value);
      setForm(settingsToForm(saved));
      setDirty(false);
      setSavedAt(new Date());
      toast('Store settings saved');
      onSaved?.();
    } catch (error) {
      setSubmitError(error.message);
      toast(error.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const restoreDefaults = () => {
    setForm(settingsToForm(defaults));
    setErrors({});
    setSubmitError('');
    setDirty(true);
    toast('Default settings loaded — save to apply them', 'info');
  };

  const handleResetStore = async () => {
    if (resetting) return;
    setResetting(true);
    setSubmitError('');
    try {
      const reset = await resetStoreData();
      clearCart();
      setForm(settingsToForm(reset));
      setErrors({});
      setDirty(false);
      setSavedAt(null);
      setResetOpen(false);
      toast('All store data deleted. Ready for a fresh start.');
      onSaved?.();
    } catch (error) {
      setSubmitError(error.message);
      toast(error.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  const previewName = form.storeName.trim() || settings.storeName;
  const previewTagline = form.tagline.trim() || settings.tagline;
  const previewAnnouncement =
    form.announcement.trim() || settings.announcement;
  const previewThreshold = Number.isFinite(thresholdNumber) && thresholdNumber >= 0 ? thresholdNumber : 0;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <section className="flex flex-col gap-4 rounded-[1.75rem] border border-forest-900/8 bg-white/75 p-5 shadow-card sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold leading-tight text-forest-950">
            Store settings
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-forest-700/70">
            Shape how your store looks and how shipping and stock alerts work. Changes are saved
            in the local demo database and apply to the storefront and new orders right away.
          </p>
        </div>
        {savedAt && !dirty && (
          <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-forest-100 px-3.5 py-2 text-[11px] font-bold text-forest-700">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Saved at{' '}
            {savedAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
          </span>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] xl:items-start">
        <div className="space-y-6">
          <SectionCard
            icon={Store}
            title="Store profile"
            description="Your store name, tagline and announcement appear across the storefront and browser tab."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="settings-store-name" label="Store name" error={errors.storeName}>
                <input
                  id="settings-store-name"
                  type="text"
                  value={form.storeName}
                  onChange={(event) => setField('storeName', event.target.value)}
                  placeholder="Lumina"
                  maxLength={70}
                  className="field-input"
                  aria-invalid={Boolean(errors.storeName)}
                  aria-describedby={errors.storeName ? 'settings-store-name-error' : undefined}
                />
              </Field>
              <Field
                id="settings-support-email"
                label="Support email"
                error={errors.supportEmail}
                hint="Shown in the storefront footer."
              >
                <input
                  id="settings-support-email"
                  type="email"
                  value={form.supportEmail}
                  onChange={(event) => setField('supportEmail', event.target.value)}
                  placeholder="hello@yourstore.example"
                  maxLength={254}
                  className="field-input"
                  aria-invalid={Boolean(errors.supportEmail)}
                  aria-describedby={
                    errors.supportEmail ? 'settings-support-email-error' : undefined
                  }
                />
              </Field>
              <div className="sm:col-span-2">
                <Field
                  id="settings-tagline"
                  label="Tagline"
                  error={errors.tagline}
                  counter={form.tagline.trim().length}
                  hint="Used in the browser tab title and footer."
                >
                  <input
                    id="settings-tagline"
                    type="text"
                    value={form.tagline}
                    onChange={(event) => setField('tagline', event.target.value)}
                    placeholder="Everyday things, thoughtfully chosen."
                    maxLength={170}
                    className="field-input"
                    aria-invalid={Boolean(errors.tagline)}
                    aria-describedby={errors.tagline ? 'settings-tagline-error' : undefined}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field
                  id="settings-announcement"
                  label="Announcement banner"
                  error={errors.announcement}
                  counter={form.announcement.trim().length}
                  hint="Shown next to the free-shipping message at the top of the storefront. Leave blank to hide it."
                >
                  <input
                    id="settings-announcement"
                    type="text"
                    value={form.announcement}
                    onChange={(event) => setField('announcement', event.target.value)}
                    placeholder="Demo store — no real payments"
                    maxLength={170}
                    className="field-input"
                    aria-invalid={Boolean(errors.announcement)}
                    aria-describedby={
                      errors.announcement ? 'settings-announcement-error' : undefined
                    }
                  />
                </Field>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            icon={Truck}
            title="Shipping & delivery"
            description="These rules are used at checkout and stored with every new order."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="settings-free-shipping"
                label="Free shipping threshold (USD)"
                error={errors.freeShippingThreshold}
                hint="Set to 0 to make every order ship free."
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-forest-500">
                    $
                  </span>
                  <input
                    id="settings-free-shipping"
                    type="number"
                    min="0"
                    max="100000"
                    step="0.01"
                    inputMode="decimal"
                    value={form.freeShippingThreshold}
                    onChange={(event) => setField('freeShippingThreshold', event.target.value)}
                    className="field-input pl-8"
                    aria-invalid={Boolean(errors.freeShippingThreshold)}
                    aria-describedby={
                      errors.freeShippingThreshold
                        ? 'settings-free-shipping-error'
                        : undefined
                    }
                  />
                </div>
              </Field>
              <Field
                id="settings-shipping-fee"
                label="Standard shipping fee (USD)"
                error={errors.shippingFee}
                hint="Charged when the subtotal is below the threshold."
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-forest-500">
                    $
                  </span>
                  <input
                    id="settings-shipping-fee"
                    type="number"
                    min="0"
                    max="1000"
                    step="0.01"
                    inputMode="decimal"
                    value={form.shippingFee}
                    onChange={(event) => setField('shippingFee', event.target.value)}
                    className="field-input pl-8"
                    aria-invalid={Boolean(errors.shippingFee)}
                    aria-describedby={errors.shippingFee ? 'settings-shipping-fee-error' : undefined}
                  />
                </div>
              </Field>
            </div>
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-forest-50 px-4 py-3 text-xs leading-5 text-forest-800">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" aria-hidden="true" />
              <p>
                <span className="font-bold">Preview: </span>
                {shippingPreview}
              </p>
            </div>
          </SectionCard>

          <SectionCard
            icon={PackageSearch}
            title="Inventory alerts"
            description="Choose when a product is flagged as low stock in the dashboard."
          >
            <div className="grid gap-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:items-start">
              <Field
                id="settings-low-stock"
                label="Low stock threshold (units)"
                error={errors.lowStockThreshold}
              >
                <input
                  id="settings-low-stock"
                  type="number"
                  min="0"
                  max="1000"
                  step="1"
                  inputMode="numeric"
                  value={form.lowStockThreshold}
                  onChange={(event) => setField('lowStockThreshold', event.target.value)}
                  className="field-input"
                  aria-invalid={Boolean(errors.lowStockThreshold)}
                  aria-describedby={
                    errors.lowStockThreshold ? 'settings-low-stock-error' : undefined
                  }
                />
              </Field>
              <div className="flex items-start gap-2.5 rounded-2xl bg-sun-100/70 px-4 py-3 text-xs leading-5 text-forest-800 sm:mt-6">
                <PackageSearch className="mt-0.5 h-4 w-4 shrink-0 text-clay-600" aria-hidden="true" />
                <p>
                  {Number.isFinite(lowStockNumber) && lowStockNumber >= 0
                    ? `Products with ${lowStockNumber} or fewer units left are highlighted as low stock on the overview and in the product catalogue.`
                    : 'Enter a whole number to preview the low-stock alert rule.'}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24">
          <section className="overflow-hidden rounded-[1.75rem] border border-forest-900/8 bg-white/80 shadow-card">
            <div className="bg-forest-950 px-4 py-2.5 text-cream-50">
              <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center text-[10px] font-semibold tracking-wide">
                <Truck className="h-3 w-3 shrink-0 text-sun-300" aria-hidden="true" />
                <span>
                  {previewThreshold <= 0
                    ? 'Free shipping on every order'
                    : `Free shipping on orders over ${formatMoneyShort(previewThreshold)}`}
                </span>
                {previewAnnouncement && (
                  <>
                    <span className="text-cream-200/50">·</span>
                    <span className="text-cream-100/80">{previewAnnouncement}</span>
                  </>
                )}
              </p>
            </div>
            <div className="bg-cream-50/80 px-5 py-6">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
                Storefront preview
              </p>
              <p className="mt-3 flex items-center gap-2.5 font-display text-2xl font-semibold leading-none tracking-tight text-forest-950">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-900 text-sun-300">
                  <Store className="h-4 w-4" aria-hidden="true" />
                </span>
                {previewName}
                <span className="text-clay-400">.</span>
              </p>
              <p className="mt-3 text-sm leading-6 text-forest-700/75">
                {previewTagline || 'Add a short tagline to describe your store.'}
              </p>
              <p className="mt-4 inline-flex items-center gap-2 text-[11px] font-semibold text-forest-600">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {form.supportEmail.trim() || 'support@yourstore.example'}
              </p>
            </div>
          </section>

          <section className="rounded-[1.75rem] border border-forest-900/8 bg-white/80 p-5 shadow-card sm:p-6">
            {submitError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={saving || !loaded}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-900 px-5 py-3.5 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800 disabled:cursor-wait disabled:opacity-65"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving settings…
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save changes
                </>
              )}
            </button>
            <button
              type="button"
              onClick={restoreDefaults}
              disabled={saving}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full border border-forest-900/15 bg-white px-5 py-3 text-xs font-bold text-forest-900 transition hover:bg-forest-50 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore defaults
            </button>
            <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-forest-600">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {dirty
                  ? 'You have unsaved changes. Save to apply them across the store.'
                  : `Settings apply to the storefront, checkout and dashboard. Low-stock alerts currently trigger at ${settings.lowStockThreshold} units or fewer.`}
              </span>
            </p>
            <p className="mt-2 flex items-start gap-2 text-[11px] leading-5 text-forest-500">
              <Megaphone className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              This is a demo store: settings are stored locally and there is no real authentication.
            </p>
          </section>
        </aside>
      </div>

      {/* Danger Zone */}
      <section className="rounded-[1.75rem] border border-red-200 bg-red-50/60 p-5 shadow-card sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-red-100 text-red-700">
              <AlertTriangle className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-red-700">
                Danger zone
              </p>
              <h2 className="mt-0.5 font-display text-xl font-semibold leading-tight text-forest-950">
                Reset store for client handover
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-forest-800/75">
                Permanently delete all products, orders, tracking history, and customer details,
                reset settings to defaults, and clear the local cart. Order IDs restart at{' '}
                <span className="font-mono font-bold">ORD-0001</span> and demo data will not
                re-seed on restart.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            disabled={saving || resetting || !loaded}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-red-300 bg-white px-5 py-3 text-xs font-bold text-red-700 transition hover:bg-red-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete all data
          </button>
        </div>
      </section>

      {resetOpen && (
        <ResetStoreModal
          busy={resetting}
          onCancel={() => {
            if (!resetting) setResetOpen(false);
          }}
          onConfirm={handleResetStore}
        />
      )}
    </form>
  );
}
