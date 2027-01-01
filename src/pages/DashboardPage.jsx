import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  LayoutDashboard,
  LockKeyhole,
  Package,
  ReceiptText,
  RefreshCw,
  Settings,
  Users,
} from 'lucide-react';
import CustomersTab from '../components/dashboard/CustomersTab.jsx';
import OrderDetailModal from '../components/dashboard/OrderDetailModal.jsx';
import OrdersTab from '../components/dashboard/OrdersTab.jsx';
import OverviewTab from '../components/dashboard/OverviewTab.jsx';
import ProductFormModal from '../components/dashboard/ProductFormModal.jsx';
import ProductsTab from '../components/dashboard/ProductsTab.jsx';
import SettingsTab from '../components/dashboard/SettingsTab.jsx';
import { api } from '../lib/api.js';
import { dashboardIdentityKey, demoModeCopy } from '../lib/dashboard.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'orders', label: 'Orders', icon: ReceiptText },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-36 rounded-[1.75rem] border border-forest-900/8 bg-white/60"
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-16 rounded-2xl bg-forest-100/60" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="h-96 rounded-[1.75rem] bg-forest-100/50" />
        <div className="h-96 rounded-[1.75rem] bg-forest-100/50" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <DashboardSkeleton />
      </div>
    );
  }

  // Keying the view by identity guarantees that data loaded for one account
  // (especially real admin data) is discarded immediately on any identity
  // change, even when auth switches directly between two signed-in users.
  return <DashboardView key={dashboardIdentityKey(user)} />;
}

function DashboardView() {
  const { user, signOut, openLogin, isSupabaseAuth } = useAuth();
  const { settings } = useSettings();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [data, setData] = useState(null);
  const [mode, setMode] = useState('demo');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [productModal, setProductModal] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const loadedRef = useRef(false);
  const loadedAdminRef = useRef(false);
  const demoCopy = demoModeCopy({ isSupabaseAuth });

  useEffect(() => {
    let cancelled = false;

    const loadDemo = async () => {
      const demo = await api.get('/demo/dashboard');
      if (cancelled) return;
      loadedRef.current = true;
      loadedAdminRef.current = false;
      setMode('demo');
      setData({
        dashboard: demo.dashboard,
        products: demo.products,
        orders: demo.orders,
        customers: demo.customers,
        notice: demo.notice,
      });
      setStatus('ready');
    };

    const load = async () => {
      setRefreshing(true);
      setError('');
      try {
        if (user) {
          try {
            const [dashboard, productData, orderData, customerData] = await Promise.all([
              api.get('/dashboard'),
              api.get('/products'),
              api.get('/orders'),
              api.get('/customers'),
            ]);
            if (cancelled) return;
            loadedRef.current = true;
            loadedAdminRef.current = true;
            setMode('admin');
            setData({
              dashboard,
              products: productData.products,
              orders: orderData.orders,
              customers: customerData,
            });
            setStatus('ready');
            return;
          } catch (err) {
            if (cancelled) return;
            // Signed-in non-admins, or local-only demo profiles when Supabase
            // Auth is not configured, fall back to the public read-only demo.
            if (![401, 403, 503].includes(err.status)) throw err;
            // Drop any live admin data before falling back so it can never stay
            // on screen (for example after an admin role or session is revoked).
            if (loadedAdminRef.current) {
              loadedRef.current = false;
              loadedAdminRef.current = false;
              setData(null);
              setMode('demo');
              setStatus('loading');
              setProductModal(null);
              setSelectedOrderId(null);
            }
          }
        }
        await loadDemo();
      } catch (err) {
        if (cancelled) return;
        setError(err.message);
        if (loadedRef.current) {
          toast(`Couldn’t refresh the dashboard: ${err.message}`, 'error');
        } else {
          setData(null);
          setStatus('error');
        }
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [user, reloadKey, toast]);

  const refresh = () => setReloadKey((value) => value + 1);

  const isAdminMode = mode === 'admin';
  const isDemoMode = !isAdminMode;
  const visibleTabs = TABS.filter((item) => item.id !== 'settings' || isAdminMode);

  const tabParam = searchParams.get('tab');
  const tab = visibleTabs.some((item) => item.id === tabParam) ? tabParam : 'overview';

  const setTab = (nextTab) => {
    const next = new URLSearchParams(searchParams);
    if (nextTab === 'overview') next.delete('tab');
    else next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const handleSignOut = async () => {
    setData(null);
    loadedRef.current = false;
    loadedAdminRef.current = false;
    setStatus('loading');
    setMode('demo');
    setProductModal(null);
    setSelectedOrderId(null);
    await signOut();
  };

  const firstName = user?.name?.trim().split(/\s+/)[0] || '';
  const selectedOrder = data?.orders.find((order) => order.id === selectedOrderId) ?? null;
  const pendingCount = data
    ? data.orders.filter(
        (order) => !['delivered', 'cancelled'].includes(order.status)
      ).length
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
            Seller dashboard
          </p>
          <h1 className="mt-2.5 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-forest-950 sm:text-5xl">
            {isAdminMode ? `Good to see you, ${firstName}.` : 'Explore the Lumina dashboard.'}
          </h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-forest-800/65">
            {isAdminMode
              ? `A live look at ${settings.storeName || 'Lumina'} — what’s selling, what’s running low, and where every order is right now.`
              : demoCopy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-forest-900/15 bg-white/70 px-4 py-2.5 text-xs font-bold text-forest-900 transition hover:border-forest-900/35 hover:bg-white"
          >
            View storefront
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing && !data}
            className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-4 py-2.5 text-xs font-bold text-cream-50 shadow-card transition hover:bg-forest-800 disabled:cursor-wait disabled:opacity-70"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {refreshing ? 'Refreshing…' : 'Refresh data'}
          </button>
        </div>
      </div>

      {isDemoMode && data && (
        <div
          role="status"
          className="mt-6 flex flex-col gap-3 rounded-[1.5rem] border border-sun-300/70 bg-sun-100/60 px-5 py-4 text-forest-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-forest-900 text-sun-300">
              <LockKeyhole className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-clay-700">
                Demo data · read only
              </p>
              <p className="mt-0.5 max-w-3xl text-xs leading-5 text-forest-800">
                {data.notice ||
                  'Sample demo data for preview only — no real customers, orders or store figures are shown.'}{' '}
                {demoCopy.bannerNote}
              </p>
            </div>
          </div>
          {!user && demoCopy.showAdminSignIn && (
            <button
              type="button"
              onClick={openLogin}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-forest-900/15 bg-white px-4 py-2.5 text-xs font-bold text-forest-900 transition hover:bg-forest-50"
            >
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
              Admin sign in
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-forest-900/15 bg-white px-4 py-2.5 text-xs font-bold text-forest-900 transition hover:bg-forest-50"
            >
              Sign out
            </button>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="no-scrollbar flex w-full gap-1 overflow-x-auto rounded-full border border-forest-900/10 bg-white/70 p-1.5 shadow-sm sm:w-fit"
          role="tablist"
          aria-label="Dashboard sections"
        >
          {visibleTabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2.5 text-xs font-bold transition sm:flex-none sm:gap-2 sm:px-5 sm:text-sm ${
                  active
                    ? 'bg-forest-900 text-cream-50 shadow-card'
                    : 'text-forest-800 hover:bg-forest-100/80'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
                {item.id === 'products' && data && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                      active ? 'bg-white/15 text-cream-50' : 'bg-forest-100 text-forest-700'
                    }`}
                  >
                    {data.products.length}
                  </span>
                )}
                {item.id === 'orders' && data && pendingCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                      active ? 'bg-sun-300 text-forest-950' : 'bg-clay-100 text-clay-700'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
                {item.id === 'customers' && data && data.customers ? (
                  <span
                    className={`hidden rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums sm:inline ${
                      active ? 'bg-white/15 text-cream-50' : 'bg-forest-100 text-forest-700'
                    }`}
                  >
                    {data.customers.stats.totalCustomers}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {data && (
          <p className="text-xs font-semibold text-forest-600">
            {isAdminMode ? (
              <>
                Signed in as <span className="text-forest-900">{user.name}</span> · admin dashboard
              </>
            ) : user ? (
              <>
                Signed in as <span className="text-forest-900">{user.name}</span> · read-only demo
              </>
            ) : (
              'Public demo · read-only · no sign-in required'
            )}
          </p>
        )}
      </div>

      <div className="mt-6" role="tabpanel" aria-label={`${tab} section`}>
        {!data && status === 'error' ? (
          <div className="rounded-[2rem] border border-clay-200 bg-clay-50 px-6 py-16 text-center">
            <h2 className="font-display text-2xl font-semibold text-forest-950">
              We couldn’t load the dashboard.
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-forest-700/75">
              {error || 'Please check that the API is running and try again.'}
            </p>
            <button
              type="button"
              onClick={refresh}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest-900 px-5 py-3 text-sm font-bold text-cream-50 transition hover:bg-forest-800"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : !data ? (
          <DashboardSkeleton />
        ) : tab === 'overview' ? (
          <OverviewTab
            data={data.dashboard}
            orders={data.orders}
            onNavigate={setTab}
            onOpenOrder={(order) => setSelectedOrderId(order.id)}
            readOnly={isDemoMode}
          />
        ) : tab === 'products' ? (
          <ProductsTab
            products={data.products}
            loading={refreshing}
            onAdd={() => setProductModal({ product: null })}
            onEdit={(product) => setProductModal({ product })}
            onRefresh={refresh}
            readOnly={isDemoMode}
            lowStockThresholdOverride={
              isDemoMode ? data.dashboard.thresholds?.lowStockThreshold : undefined
            }
          />
        ) : tab === 'orders' ? (
          <OrdersTab
            orders={data.orders}
            loading={refreshing}
            onRefresh={refresh}
            onOpenOrder={(order) => setSelectedOrderId(order.id)}
            readOnly={isDemoMode}
          />
        ) : tab === 'customers' ? (
          <CustomersTab data={data.customers} loading={refreshing} onRefresh={refresh} />
        ) : (
          <SettingsTab onSaved={refresh} />
        )}
      </div>

      {!isDemoMode && productModal && (
        <ProductFormModal
          key={productModal.product?.id ?? 'new'}
          product={productModal.product}
          products={data?.products ?? []}
          onClose={() => setProductModal(null)}
          onSaved={refresh}
        />
      )}

      {selectedOrder && (
        <OrderDetailModal
          key={selectedOrder.id}
          order={selectedOrder}
          onClose={() => setSelectedOrderId(null)}
          onUpdated={refresh}
          readOnly={isDemoMode}
        />
      )}
    </div>
  );
}
