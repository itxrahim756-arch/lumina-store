import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Globe2,
  Headphones,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import ProductCard from '../components/ProductCard.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { api } from '../lib/api.js';
import { formatMoney, formatMoneyShort } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Sort: Featured' },
  { value: 'price-asc', label: 'Price: Low to high' },
  { value: 'price-desc', label: 'Price: High to low' },
  { value: 'name', label: 'Name: A to Z' },
];

function SkeletonGrid() {
  return (
    <div className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="animate-pulse">
          <div className="aspect-[4/5] rounded-[1.75rem] bg-forest-100/70" />
          <div className="mt-4 h-3 w-16 rounded-full bg-forest-100" />
          <div className="mt-3 h-5 w-4/5 rounded-full bg-forest-100" />
          <div className="mt-2 h-4 w-full rounded-full bg-forest-100/70" />
          <div className="mt-5 flex items-center justify-between">
            <div className="h-6 w-20 rounded-full bg-forest-100" />
            <div className="h-8 w-24 rounded-full bg-forest-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const { requireAuth } = useAuth();
  const { addItem, setOpen: setCartOpen } = useCart();
  const { settings } = useSettings();
  const { toast } = useToast();
  const freeShippingCopy =
    settings.freeShippingThreshold <= 0
      ? 'Free shipping on every order'
      : `Free shipping over ${formatMoneyShort(settings.freeShippingThreshold)}`;

  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('featured');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setError('');
    api
      .get('/products')
      .then((data) => {
        if (cancelled) return;
        setProducts(data.products);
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
  }, [reloadKey]);

  const categories = useMemo(() => {
    const seen = [];
    for (const product of products) {
      if (!seen.includes(product.category)) seen.push(product.category);
    }
    return ['All', ...seen];
  }, [products]);

  const categoryCards = useMemo(() => {
    const map = new Map();
    for (const product of products) {
      if (!map.has(product.category)) {
        map.set(product.category, {
          name: product.category,
          count: 0,
          imageUrl: product.imageUrl,
          minPrice: product.salePrice,
        });
      }
      const entry = map.get(product.category);
      entry.count += 1;
      if (!entry.imageUrl && product.imageUrl) entry.imageUrl = product.imageUrl;
      if (product.salePrice < entry.minPrice) entry.minPrice = product.salePrice;
    }
    return [...map.values()];
  }, [products]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = products.filter((product) => {
      const matchesCategory = category === 'All' || product.category === category;
      const haystack = `${product.name} ${product.description} ${product.category}`.toLowerCase();
      return matchesCategory && (!query || haystack.includes(query));
    });
    const sorted = [...list];
    if (sort === 'price-asc') sorted.sort((a, b) => a.salePrice - b.salePrice);
    if (sort === 'price-desc') sorted.sort((a, b) => b.salePrice - a.salePrice);
    if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    return sorted;
  }, [products, category, search, sort]);

  const heroProduct =
    products.find((product) => /headphones/i.test(product.name)) ?? products[0] ?? null;
  const spotlightProduct =
    products.find((product) => /sneakers|runner/i.test(product.name)) ??
    products.find((product) => product.id !== heroProduct?.id) ??
    null;

  const filtersActive = search.trim() !== '' || category !== 'All' || sort !== 'featured';

  const scrollToShop = () => {
    document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const selectCategoryAndScroll = (name) => {
    setCategory(name);
    scrollToShop();
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setSort('featured');
  };

  const handleAdd = (product, quantity = 1) => {
    requireAuth(() => {
      addItem(product, quantity);
      toast(`${product.name} added to your cart`);
      setCartOpen(true);
    });
  };

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-[26rem] w-[26rem] rounded-full bg-sun-200/60 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-1/2 h-72 w-72 rounded-full bg-clay-200/45 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16 lg:px-8 lg:pb-24 lg:pt-16">
          <div className="rise-enter">
            <span className="inline-flex items-center gap-2 rounded-full border border-forest-900/10 bg-white/70 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-forest-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-clay-500" aria-hidden="true" />
              Nationwide storefront · Curated essentials
            </span>

            <h1 className="mt-6 font-display text-[2.9rem] font-semibold leading-[0.98] tracking-[-0.03em] text-forest-950 sm:text-6xl lg:text-[4.9rem]">
              Everyday things,
              <br />
              <span className="italic text-forest-600">thoughtfully</span> chosen.
            </h1>

            <p className="mt-6 max-w-lg text-base leading-7 text-forest-800/70 sm:text-lg">
              Quality tech, apparel, and home essentials shipped nationwide — with clear pricing,
              instant order tracking, and simple checkout.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToShop}
                className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-6 py-3.5 text-sm font-bold text-cream-50 shadow-card transition hover:-translate-y-0.5 hover:bg-forest-800"
              >
                Shop the collection
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <Link
                to={heroProduct ? `/product/${heroProduct.id}` : '/#shop'}
                className="inline-flex items-center gap-2 rounded-full border border-forest-900/15 bg-white/60 px-6 py-3.5 text-sm font-bold text-forest-900 transition hover:border-forest-900/35 hover:bg-white"
              >
                Meet the bestseller
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-xs font-bold text-forest-700">
              <span className="inline-flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-forest-100 text-forest-700">
                  <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                {freeShippingCopy}
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-sun-100 text-clay-600">
                  <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                Live order tracking
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-clay-100 text-clay-600">
                  <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                No password needed
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[430px] lg:max-w-none">
            <div
              aria-hidden="true"
              className="absolute -right-2 -top-5 h-24 w-24 rounded-full border-[10px] border-sun-300/80 sm:-right-5 sm:h-32 sm:w-32"
            />
            <div className="relative mx-auto aspect-[4/5] w-[86%]">
              <div
                aria-hidden="true"
                className="absolute inset-0 translate-x-4 translate-y-4 rounded-[2.75rem] bg-sun-300"
              />
              <div className="relative h-full overflow-hidden rounded-[2.75rem] border-[6px] border-cream-50 bg-forest-100 shadow-lift">
                <ProductImage
                  src={heroProduct?.imageUrl || '/images/seed/headphones.jpg'}
                  alt={heroProduct?.name || 'Aurora Wireless Headphones'}
                  className="h-full w-full"
                  loading="eager"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-forest-950/55 to-transparent"
                />
                {heroProduct && (
                  <Link
                    to={`/product/${heroProduct.id}`}
                    className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-2xl bg-cream-50/95 px-4 py-3 text-forest-950 shadow-card backdrop-blur transition hover:bg-white"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-clay-600">
                        Editor’s pick
                      </p>
                      <p className="truncate font-display text-lg font-semibold leading-tight">
                        {heroProduct.name}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-forest-900 px-3 py-1.5 text-xs font-extrabold text-cream-50">
                      {formatMoney(heroProduct.salePrice)}
                    </span>
                  </Link>
                )}
              </div>
            </div>

            <div className="absolute -left-1 top-6 hidden items-center gap-3 rounded-2xl border border-white/70 bg-white/95 px-4 py-3 shadow-soft backdrop-blur sm:flex lg:-left-2">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-forest-900 text-sun-300">
                <Truck className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
                  On the house
                </p>
                <p className="text-sm font-extrabold text-forest-950">{freeShippingCopy}</p>
              </div>
            </div>

            <div className="absolute -right-1 bottom-24 hidden items-center gap-3 rounded-2xl border border-white/70 bg-white/95 px-4 py-3 shadow-soft backdrop-blur md:flex lg:right-0">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-clay-100 text-clay-600">
                <PackageCheck className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-forest-500">
                  From cart to door
                </p>
                <p className="text-sm font-extrabold text-forest-950">Track every step</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* National Service / Trust Strip */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8 lg:pb-16">
        <div className="grid gap-4 rounded-[2rem] border border-forest-900/8 bg-white/75 p-5 shadow-card sm:grid-cols-2 lg:grid-cols-4 lg:p-6">
          {[
            {
              icon: Truck,
              title: 'Nationwide delivery',
              detail: freeShippingCopy,
              tone: 'bg-forest-100 text-forest-700',
            },
            {
              icon: PackageCheck,
              title: 'Real-time tracking',
              detail: 'Follow every order step online',
              tone: 'bg-sun-100 text-amber-800',
            },
            {
              icon: RotateCcw,
              title: 'Simple 30-day policy',
              detail: 'Hassle-free demo returns copy',
              tone: 'bg-clay-100 text-clay-700',
            },
            {
              icon: Headphones,
              title: 'Dedicated support',
              detail: settings.supportEmail || 'Help whenever you need it',
              tone: 'bg-sky-50 text-sky-700',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3.5 rounded-2xl p-2">
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${item.tone}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-forest-950">{item.title}</p>
                  <p className="mt-0.5 truncate text-xs font-medium text-forest-600">
                    {item.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Shop by Category */}
      {status === 'ready' && categoryCards.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8 lg:pb-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
                Shop by department
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
                Browse categories.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => selectCategoryAndScroll('All')}
              className="inline-flex w-fit items-center gap-1.5 text-xs font-extrabold text-forest-800 transition hover:text-clay-600"
            >
              View full catalog
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {categoryCards.slice(0, 4).map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => selectCategoryAndScroll(item.name)}
                className="group relative overflow-hidden rounded-[1.75rem] border border-forest-900/8 bg-white/80 text-left shadow-card transition hover:-translate-y-1 hover:shadow-lift"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-forest-100">
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-full w-full"
                    imageClassName="object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-forest-950/65 via-forest-950/15 to-transparent"
                  />
                  <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2 text-cream-50">
                    <div>
                      <p className="font-display text-xl font-semibold leading-tight">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-cream-100/80">
                        {item.count} {item.count === 1 ? 'item' : 'items'} · From{' '}
                        {formatMoneyShort(item.minPrice)}
                      </p>
                    </div>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cream-50/90 text-forest-950 transition group-hover:bg-sun-300">
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Spotlight */}
      {status === 'ready' && spotlightProduct && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid overflow-hidden rounded-[2.5rem] bg-clay-100 md:grid-cols-2">
            <div className="flex flex-col justify-center p-8 sm:p-12">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-700">
                The weekend edit
              </p>
              <h2 className="mt-3 max-w-md font-display text-3xl font-semibold leading-[1.05] tracking-tight text-forest-950 sm:text-4xl lg:text-[2.75rem]">
                A little color goes a <span className="italic">long</span> way.
              </h2>
              <p className="mt-4 max-w-md text-sm leading-7 text-forest-800/75 sm:text-base">
                Playful pieces for slower mornings, longer walks and everything in between.
                Meet {spotlightProduct.name} — one of the small joys in this week’s edit.
              </p>
              <div className="mt-7">
                <Link
                  to={`/product/${spotlightProduct.id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-sm font-bold text-cream-50 transition hover:bg-forest-800"
                >
                  Take a closer look
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
            <div className="relative min-h-[260px] md:min-h-[390px]">
              <ProductImage
                src={spotlightProduct.imageUrl}
                alt={spotlightProduct.name}
                className="absolute inset-0 h-full w-full"
                imageClassName="object-cover"
              />
              <span className="absolute bottom-5 right-5 rounded-full bg-cream-50/95 px-4 py-2 text-xs font-extrabold text-forest-950 shadow-card backdrop-blur">
                {formatMoney(spotlightProduct.salePrice)}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Shop */}
      <section
        id="shop"
        className="mx-auto max-w-7xl scroll-mt-28 px-4 py-16 sm:px-6 lg:px-8 lg:py-24"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
              The collection
            </p>
            <h2 className="mt-3 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-forest-950 sm:text-5xl">
              Find your new favourite.
            </h2>
            <p className="mt-4 text-base leading-7 text-forest-800/65">
              {products.length > 0
                ? `${products.length} curated ${products.length === 1 ? 'item' : 'items'} ready to ship nationwide. Browse by category, search for something specific, or sort by price.`
                : 'Curated essentials for everyday life. Browse by category, search for something specific, or simply see what catches your eye.'}
            </p>
          </div>

          <div className="w-full lg:max-w-xs">
            <label htmlFor="product-search" className="sr-only">
              Search products
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-500"
                aria-hidden="true"
              />
              <input
                id="product-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search the collection…"
                className="field-input py-3 pl-11 pr-10"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-forest-500 transition hover:bg-forest-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1" role="group" aria-label="Filter by category">
            {categories.map((item) => {
              const active = category === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  aria-pressed={active}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-forest-900 text-cream-50 shadow-card'
                      : 'border border-forest-900/12 bg-white/60 text-forest-800 hover:border-forest-900/30 hover:bg-white'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span className="text-xs font-semibold text-forest-600" aria-live="polite">
              {status === 'ready'
                ? `${filtered.length} ${filtered.length === 1 ? 'piece' : 'pieces'}`
                : ''}
            </span>
            <div className="relative">
              <label htmlFor="product-sort" className="sr-only">
                Sort products
              </label>
              <select
                id="product-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="field-input appearance-none py-2.5 pl-4 pr-9 text-xs font-bold"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-600"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {status === 'loading' && <SkeletonGrid />}

        {status === 'error' && (
          <div className="mt-10 rounded-[2rem] border border-clay-200 bg-clay-50 px-6 py-14 text-center">
            <h3 className="font-display text-2xl font-semibold text-forest-950">
              We couldn’t load the collection.
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-forest-700/75">
              {error || 'Please check that the API is running and try again.'}
            </p>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-sm font-bold text-cream-50 transition hover:bg-forest-800"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {status === 'ready' && filtered.length === 0 && (
          <div className="mt-10 rounded-[2rem] border border-forest-900/10 bg-white/60 px-6 py-16 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-forest-100 text-forest-600">
              <Search className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-5 font-display text-2xl font-semibold text-forest-950">
              Nothing matches just yet.
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-forest-700/70">
              Try a different search or category — or clear the filters to see the whole
              collection again.
            </p>
            {filtersActive && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-6 inline-flex items-center gap-2 rounded-full border border-forest-900/15 bg-white px-5 py-2.5 text-sm font-bold text-forest-900 transition hover:bg-forest-100"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {status === 'ready' && filtered.length > 0 && (
          <div className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} onAdd={handleAdd} />
            ))}
          </div>
        )}
      </section>

      {/* Nationwide coverage & tracking banner */}
      <section className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-forest-950 px-6 py-12 text-cream-50 shadow-lift sm:px-12 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-sun-300/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-clay-400/15 blur-3xl"
          />
          <div className="relative grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-sun-300">
                <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delivering across the country
              </span>
              <h2 className="mt-4 max-w-xl font-display text-3xl font-semibold leading-[1.05] tracking-tight sm:text-4xl lg:text-[2.75rem]">
                Every order tracked from warehouse to doorstep.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-7 text-cream-100/75 sm:text-base">
                Get an instant order code and live tracking timeline the moment you check out. No
                guesswork, no waiting for emails — just clear status updates at every milestone.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/orders"
                  className="inline-flex items-center gap-2 rounded-full bg-sun-300 px-6 py-3 text-sm font-bold text-forest-950 transition hover:bg-sun-200"
                >
                  Track an order
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={scrollToShop}
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold text-cream-50 transition hover:bg-white/15"
                >
                  Browse catalog
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Delivery reach', value: 'Nationwide', icon: Truck },
                { label: 'Tracking', value: 'Live steps', icon: PackageCheck },
                { label: 'Checkout', value: 'Demo ready', icon: ShieldCheck },
                { label: 'Catalog', value: `${products.length || 0} items`, icon: Sparkles },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm"
                  >
                    <Icon className="h-5 w-5 text-sun-300" aria-hidden="true" />
                    <p className="mt-3 font-display text-2xl font-semibold leading-none text-cream-50">
                      {stat.value}
                    </p>
                    <p className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-cream-100/55">
                      {stat.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
