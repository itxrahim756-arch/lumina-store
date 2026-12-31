import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ImagePlus,
  Link2,
  Loader2,
  PackagePlus,
  Pencil,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import ProductImage from '../ProductImage.jsx';
import { api } from '../../lib/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useBackdropDismiss, useEscapeKey, useLockBodyScroll } from '../../lib/hooks.js';

const CATEGORY_SUGGESTIONS = ['Tech', 'Fashion', 'Home', 'Accessories'];
const MAX_IMAGE_BYTES = 1.8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_IMAGE_LENGTH = 2_500_000;

function initialForm(product) {
  if (!product) {
    return {
      name: '',
      category: '',
      description: '',
      costPrice: '',
      salePrice: '',
      quantity: '',
      imageUrl: '',
    };
  }
  return {
    name: product.name,
    category: product.category,
    description: product.description,
    costPrice: String(product.costPrice),
    salePrice: String(product.salePrice),
    quantity: String(product.quantity),
    imageUrl: product.imageUrl || '',
  };
}

function parseAmount(raw) {
  const text = String(raw).trim();
  if (!text) return { ok: false, error: 'This field is required.' };
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false, error: 'Enter a valid amount (0 or more).' };
  const value = Number(text);
  if (!Number.isFinite(value) || value > 1_000_000) {
    return { ok: false, error: 'Must be between 0 and 1,000,000.' };
  }
  return { ok: true, value: Math.round((value + Number.EPSILON) * 100) / 100 };
}

function validateImage(value) {
  const imageUrl = value.trim();
  if (!imageUrl) return { ok: true, value: '' };
  if (imageUrl.length > MAX_IMAGE_LENGTH) {
    return { ok: false, error: 'Image is too large. Use an image under about 1.8 MB or paste an image URL.' };
  }
  const isHttp = /^https?:\/\/[^\s]+$/i.test(imageUrl);
  const isLocal = /^\/images\/[A-Za-z0-9._/-]+$/.test(imageUrl) && !imageUrl.includes('..');
  const isUpload = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(imageUrl);
  if (!isHttp && !isLocal && !isUpload) {
    return {
      ok: false,
      error: 'Use an http(s) image URL, upload an image, or use a local /images/ path.',
    };
  }
  return { ok: true, value: imageUrl };
}

function validateForm(form) {
  const errors = {};

  const name = form.name.trim();
  if (name.length < 2 || name.length > 100) {
    errors.name = 'Name must be between 2 and 100 characters.';
  }

  const category = form.category.trim();
  if (category.length < 2 || category.length > 50) {
    errors.category = 'Category must be between 2 and 50 characters.';
  }

  const description = form.description.trim();
  if (description.length < 10 || description.length > 2000) {
    errors.description = 'Description must be between 10 and 2000 characters.';
  }

  const costPrice = parseAmount(form.costPrice);
  if (!costPrice.ok) errors.costPrice = costPrice.error;

  const salePrice = parseAmount(form.salePrice);
  if (!salePrice.ok) errors.salePrice = salePrice.error;

  const quantityText = String(form.quantity).trim();
  let quantity = null;
  if (!/^\d+$/.test(quantityText)) {
    errors.quantity = 'Enter a whole number (0 or more).';
  } else {
    quantity = Number(quantityText);
    if (!Number.isSafeInteger(quantity) || quantity > 1_000_000) {
      errors.quantity = 'Stock must be between 0 and 1,000,000.';
    }
  }

  const imageUrl = validateImage(form.imageUrl);
  if (!imageUrl.ok) errors.imageUrl = imageUrl.error;

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      name,
      category,
      description,
      costPrice: costPrice.value,
      salePrice: salePrice.value,
      quantity,
      imageUrl: imageUrl.value,
    },
  };
}

function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 text-xs font-semibold text-clay-700">
      {children}
    </p>
  );
}

export default function ProductFormModal({ product, products = [], onClose, onSaved }) {
  const isEdit = Boolean(product);
  const { toast } = useToast();
  const [form, setForm] = useState(() => initialForm(product));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const fileInputRef = useRef(null);
  const firstFieldRef = useRef(null);

  useLockBodyScroll(true);
  useEscapeKey(!saving, onClose);
  const overlayDismiss = useBackdropDismiss(!saving, onClose);
  const backdropDismiss = useBackdropDismiss(!saving, onClose);

  const categorySuggestions = useMemo(() => {
    const all = [...CATEGORY_SUGGESTIONS, ...products.map((item) => item.category)];
    return [...new Set(all)].sort((a, b) => a.localeCompare(b));
  }, [products]);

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

  const costValue = parseAmount(form.costPrice);
  const saleValue = parseAmount(form.salePrice);
  const previewProfit =
    costValue.ok && saleValue.ok ? Math.round((saleValue.value - costValue.value) * 100) / 100 : null;
  const previewMargin =
    previewProfit !== null && saleValue.value > 0
      ? Math.round((previewProfit / saleValue.value) * 1000) / 10
      : null;

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setErrors((previous) => ({
        ...previous,
        imageUrl: 'Upload a PNG, JPG, WebP or GIF image.',
      }));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrors((previous) => ({
        ...previous,
        imageUrl: 'Image is too large. Choose an image under 1.8 MB, or paste an image URL instead.',
      }));
      return;
    }

    setReadingImage(true);
    const reader = new FileReader();
    reader.onload = () => {
      setReadingImage(false);
      if (typeof reader.result !== 'string') {
        setErrors((previous) => ({ ...previous, imageUrl: 'We could not read that image. Try another file.' }));
        return;
      }
      setForm((previous) => ({ ...previous, imageUrl: reader.result }));
      setErrors((previous) => {
        if (!previous.imageUrl) return previous;
        const next = { ...previous };
        delete next.imageUrl;
        return next;
      });
      setSubmitError('');
    };
    reader.onerror = () => {
      setReadingImage(false);
      setErrors((previous) => ({ ...previous, imageUrl: 'We could not read that image. Try another file.' }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving || readingImage) return;

    const result = validateForm(form);
    if (!result.ok) {
      setErrors(result.errors);
      toast('Please check the highlighted product fields.', 'error');
      firstFieldRef.current?.focus();
      return;
    }

    setSaving(true);
    setSubmitError('');
    try {
      const data = isEdit
        ? await api.put(`/products/${product.id}`, result.value)
        : await api.post('/products', result.value);
      toast(isEdit ? `${data.product.name} updated` : `${data.product.name} added to the store`);
      onSaved(data.product);
      onClose();
    } catch (error) {
      setSubmitError(error.message);
      toast(error.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputErrorProps = (field) => ({
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `product-${field}-error` : undefined,
  });

  return (
    <div
      className="fade-enter fixed inset-0 z-[75] overflow-y-auto bg-forest-950/55 backdrop-blur-sm"
      {...overlayDismiss}
    >
      <div
        className="flex min-h-full items-start justify-center p-4 sm:items-center sm:p-6"
        {...backdropDismiss}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-form-title"
          className="modal-enter relative my-2 w-full max-w-3xl rounded-[2rem] border border-white/70 bg-cream-50 shadow-lift"
        >
          <div className="flex items-start justify-between gap-4 border-b border-forest-900/10 px-6 py-6 sm:px-8">
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-forest-900 text-sun-300">
                {isEdit ? (
                  <Pencil className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <PackagePlus className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
                  {isEdit ? 'Edit product' : 'New product'}
                </p>
                <h2
                  id="product-form-title"
                  className="mt-1 font-display text-2xl font-semibold leading-tight text-forest-950 sm:text-3xl"
                >
                  {isEdit ? product.name : 'Add something to the collection'}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="Close product form"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-forest-900/10 bg-white/70 text-forest-800 transition hover:bg-forest-100 disabled:opacity-50"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="px-6 py-6 sm:px-8 sm:py-8">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_230px]">
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="product-name" className="mb-1.5 block text-xs font-bold text-forest-800">
                      Product name
                    </label>
                    <input
                      ref={firstFieldRef}
                      id="product-name"
                      type="text"
                      value={form.name}
                      onChange={(event) => setField('name', event.target.value)}
                      placeholder="e.g. Cove Ceramic Planter"
                      maxLength={120}
                      className="field-input"
                      {...inputErrorProps('name')}
                    />
                    <FieldError id="product-name-error">{errors.name}</FieldError>
                  </div>

                  <div>
                    <label htmlFor="product-category" className="mb-1.5 block text-xs font-bold text-forest-800">
                      Category
                    </label>
                    <input
                      id="product-category"
                      type="text"
                      list="product-category-options"
                      value={form.category}
                      onChange={(event) => setField('category', event.target.value)}
                      placeholder="e.g. Home"
                      maxLength={60}
                      className="field-input"
                      {...inputErrorProps('category')}
                    />
                    <datalist id="product-category-options">
                      {categorySuggestions.map((item) => (
                        <option key={item} value={item} />
                      ))}
                    </datalist>
                    <FieldError id="product-category-error">{errors.category}</FieldError>
                  </div>

                  <div>
                    <label htmlFor="product-quantity" className="mb-1.5 block text-xs font-bold text-forest-800">
                      Quantity in stock
                    </label>
                    <input
                      id="product-quantity"
                      type="number"
                      min="0"
                      max="1000000"
                      step="1"
                      inputMode="numeric"
                      value={form.quantity}
                      onChange={(event) => setField('quantity', event.target.value)}
                      placeholder="0"
                      className="field-input"
                      {...inputErrorProps('quantity')}
                    />
                    <FieldError id="product-quantity-error">{errors.quantity}</FieldError>
                  </div>

                  <div>
                    <label htmlFor="product-cost" className="mb-1.5 block text-xs font-bold text-forest-800">
                      Cost price (USD)
                    </label>
                    <input
                      id="product-cost"
                      type="number"
                      min="0"
                      max="1000000"
                      step="0.01"
                      inputMode="decimal"
                      value={form.costPrice}
                      onChange={(event) => setField('costPrice', event.target.value)}
                      placeholder="0.00"
                      className="field-input"
                      {...inputErrorProps('costPrice')}
                    />
                    <FieldError id="product-costPrice-error">{errors.costPrice}</FieldError>
                  </div>

                  <div>
                    <label htmlFor="product-sale" className="mb-1.5 block text-xs font-bold text-forest-800">
                      Sale price (USD)
                    </label>
                    <input
                      id="product-sale"
                      type="number"
                      min="0"
                      max="1000000"
                      step="0.01"
                      inputMode="decimal"
                      value={form.salePrice}
                      onChange={(event) => setField('salePrice', event.target.value)}
                      placeholder="0.00"
                      className="field-input"
                      {...inputErrorProps('salePrice')}
                    />
                    <FieldError id="product-salePrice-error">{errors.salePrice}</FieldError>
                    {previewProfit !== null && (
                      <p
                        className={`mt-1.5 text-xs font-semibold ${
                          previewProfit < 0 ? 'text-clay-700' : 'text-forest-600'
                        }`}
                      >
                        {previewProfit < 0 ? 'Loss of ' : 'Profit of '}
                        {new Intl.NumberFormat('en-US', {
                          style: 'currency',
                          currency: 'USD',
                        }).format(Math.abs(previewProfit))}{' '}
                        per unit
                        {previewMargin !== null
                          ? ` · ${previewMargin.toFixed(1)}% margin`
                          : ''}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="product-description" className="mb-1.5 block text-xs font-bold text-forest-800">
                      Description
                    </label>
                    <textarea
                      id="product-description"
                      rows={4}
                      value={form.description}
                      onChange={(event) => setField('description', event.target.value)}
                      placeholder="Describe what makes this piece special (at least 10 characters)."
                      className="field-input resize-y leading-6"
                      {...inputErrorProps('description')}
                    />
                    <div className="mt-1.5 flex items-center justify-between gap-3">
                      <FieldError id="product-description-error">{errors.description}</FieldError>
                      <span
                        className={`ml-auto text-[11px] font-semibold tabular-nums ${
                          form.description.trim().length > 2000
                            ? 'text-clay-700'
                            : 'text-forest-500'
                        }`}
                      >
                        {form.description.trim().length}/2000
                      </span>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="product-image" className="mb-1.5 block text-xs font-bold text-forest-800">
                      Product image
                    </label>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <div className="relative flex-1">
                        <Link2
                          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-500"
                          aria-hidden="true"
                        />
                        <input
                          id="product-image"
                          type="text"
                          inputMode="url"
                          value={form.imageUrl.startsWith('data:') ? '' : form.imageUrl}
                          onChange={(event) => setField('imageUrl', event.target.value)}
                          placeholder={
                            form.imageUrl.startsWith('data:')
                              ? 'Uploaded image is ready below'
                              : 'Paste an image URL or /images/... path'
                          }
                          className="field-input pl-11"
                          disabled={form.imageUrl.startsWith('data:')}
                          {...inputErrorProps('imageUrl')}
                        />
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <input
                          ref={fileInputRef}
                          id="product-image-upload"
                          type="file"
                          accept={ALLOWED_IMAGE_TYPES.join(',')}
                          onChange={handleFileChange}
                          className="sr-only"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={readingImage}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-forest-900/15 bg-white px-4 py-3 text-xs font-bold text-forest-900 transition hover:bg-forest-50 disabled:opacity-60 sm:flex-none"
                        >
                          {readingImage ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Upload className="h-4 w-4" aria-hidden="true" />
                          )}
                          Upload image
                        </button>
                        {form.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setField('imageUrl', '')}
                            aria-label="Remove image"
                            title="Remove image"
                            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-forest-900/15 bg-white text-forest-600 transition hover:bg-clay-100 hover:text-clay-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                    <FieldError id="product-imageUrl-error">{errors.imageUrl}</FieldError>
                    <p className="mt-1.5 text-[11px] leading-5 text-forest-600/80">
                      Upload a PNG, JPG, WebP or GIF up to 1.8 MB, or paste an image link. No image
                      is fine too — a placeholder will be shown.
                    </p>
                  </div>
                </div>
              </div>

              {/* Live preview card */}
              <aside className="lg:sticky lg:top-4 lg:self-start">
                <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-forest-500">
                  Storefront preview
                </p>
                <div className="overflow-hidden rounded-3xl border border-forest-900/8 bg-white/75 p-3 shadow-card">
                  <ProductImage
                    src={form.imageUrl}
                    alt={form.name.trim() || 'Product preview'}
                    className="aspect-[4/5] w-full rounded-2xl"
                    loading="eager"
                  />
                  <div className="px-1 pb-1 pt-3">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
                      {form.category.trim() || 'Category'}
                    </p>
                    <p className="mt-1 line-clamp-2 font-display text-lg font-semibold leading-tight text-forest-950">
                      {form.name.trim() || 'Product name'}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-semibold text-forest-950">
                        {saleValue.ok
                          ? new Intl.NumberFormat('en-US', {
                              style: 'currency',
                              currency: 'USD',
                            }).format(saleValue.value)
                          : '$0.00'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] ${
                          form.quantity !== '' && Number(form.quantity) <= 0
                            ? 'bg-forest-950/90 text-cream-50'
                            : form.quantity !== '' && Number(form.quantity) <= 5
                              ? 'bg-clay-500 text-white'
                              : 'bg-forest-100 text-forest-800'
                        }`}
                      >
                        {form.quantity === '' || Number.isNaN(Number(form.quantity))
                          ? 'In stock'
                          : Number(form.quantity) <= 0
                            ? 'Sold out'
                            : `${form.quantity} in stock`}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-forest-600">
                  <ImagePlus className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Cost price stays private in the dashboard; shoppers only see the sale price.
                </p>
              </aside>
            </div>

            {submitError && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="sticky bottom-0 -mx-6 mt-8 flex flex-col-reverse gap-3 rounded-b-[2rem] border-t border-forest-900/10 bg-cream-50/95 px-6 py-4 backdrop-blur sm:-mx-8 sm:flex-row sm:items-center sm:justify-end sm:px-8 sm:py-5">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-full border border-forest-900/15 bg-white px-5 py-3 text-sm font-bold text-forest-900 transition hover:bg-forest-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || readingImage}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-forest-900 px-6 py-3 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800 disabled:cursor-wait disabled:opacity-65"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {isEdit ? 'Saving changes…' : 'Adding product…'}
                  </>
                ) : isEdit ? (
                  'Save changes'
                ) : (
                  'Add product'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
