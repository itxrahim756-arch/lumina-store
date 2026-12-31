import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  ShoppingBag,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import Logo from './Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatMoneyShort } from '../lib/format.js';

export default function Header() {
  const { user, openLogin, signOut } = useAuth();
  const { count, setOpen: setCartOpen } = useCart();
  const { settings } = useSettings();
  const { toast } = useToast();
  const freeShippingCopy =
    settings.freeShippingThreshold <= 0
      ? 'Free shipping on every order'
      : `Free shipping on orders over ${formatMoneyShort(settings.freeShippingThreshold)}`;
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const closeMobile = () => setMobileOpen(false);

  const handleSignOut = () => {
    signOut();
    closeMobile();
    toast('Signed out. See you soon!', 'info');
    navigate('/');
  };

  const handleSignIn = () => {
    closeMobile();
    openLogin();
  };

  const firstName = user?.name?.split(' ')[0] ?? '';

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-forest-950 text-cream-50">
        <p className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-center text-[11px] font-semibold tracking-wide sm:text-xs">
          <Truck className="h-3.5 w-3.5 shrink-0 text-sun-300" aria-hidden="true" />
          <span>
            {freeShippingCopy}
            {settings.announcement && (
              <>
                <span className="mx-1.5 text-cream-200/50">·</span>
                <span className="text-cream-100/80">{settings.announcement}</span>
              </>
            )}
          </span>
        </p>
      </div>

      <div className="relative border-b border-forest-900/10 bg-cream-50/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo onClick={closeMobile} />

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            <Link
              to="/#shop"
              className="rounded-full px-4 py-2 text-sm font-bold text-forest-800 transition hover:bg-forest-100/70"
            >
              Shop
            </Link>
            <Link
              to="/orders"
              className="rounded-full px-4 py-2 text-sm font-bold text-forest-800 transition hover:bg-forest-100/70"
            >
              {user ? 'My orders' : 'Track order'}
            </Link>
            {user && (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold text-forest-800 transition hover:bg-forest-100/70"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                Dashboard
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {!user ? (
              <button
                type="button"
                onClick={openLogin}
                aria-label="Sign in"
                className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-3.5 py-2.5 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800 sm:px-4"
              >
                <UserRound className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign in</span>
              </button>
            ) : (
              <div className="hidden items-center gap-2 md:flex">
                <span className="flex items-center gap-2 rounded-full border border-forest-900/10 bg-white/70 py-1 pl-1 pr-3">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-sun-300 font-display text-sm font-bold text-forest-950">
                    {firstName.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[6.5rem] truncate text-xs font-bold text-forest-900">
                    {firstName}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  title="Sign out"
                  className="grid h-10 w-10 place-items-center rounded-full border border-forest-900/10 bg-white/70 text-forest-700 transition hover:bg-clay-100 hover:text-clay-700"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open cart, ${count} ${count === 1 ? 'item' : 'items'}`}
              className="relative grid h-10 w-10 place-items-center rounded-full border border-forest-900/10 bg-white/70 text-forest-900 transition hover:bg-forest-100"
            >
              <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />
              {count > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-clay-500 px-1 text-[11px] font-extrabold leading-none text-white shadow-sm">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((value) => !value)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              className="grid h-10 w-10 place-items-center rounded-full border border-forest-900/10 bg-white/70 text-forest-900 transition hover:bg-forest-100 lg:hidden"
            >
              {mobileOpen ? (
                <X className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="fade-enter absolute inset-x-0 top-full border-b border-forest-900/10 bg-cream-50 px-4 pb-5 pt-2 shadow-soft lg:hidden">
            <nav className="flex flex-col" aria-label="Mobile">
              <Link
                to="/#shop"
                onClick={closeMobile}
                className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-forest-900 transition hover:bg-forest-100"
              >
                <ShoppingBag className="h-4 w-4 text-forest-500" aria-hidden="true" />
                Shop the collection
              </Link>
              <Link
                to="/orders"
                onClick={closeMobile}
                className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-forest-900 transition hover:bg-forest-100"
              >
                <PackageSearch className="h-4 w-4 text-forest-500" aria-hidden="true" />
                {user ? 'My orders' : 'Track an order'}
              </Link>
              {user && (
                <Link
                  to="/dashboard"
                  onClick={closeMobile}
                  className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-forest-900 transition hover:bg-forest-100"
                >
                  <LayoutDashboard className="h-4 w-4 text-forest-500" aria-hidden="true" />
                  Store dashboard
                </Link>
              )}
            </nav>

            <div className="mt-3 border-t border-forest-900/10 px-1 pt-4">
              {user ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sun-300 font-display text-sm font-bold text-forest-950">
                      {firstName.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-forest-950">{user.name}</p>
                      <p className="truncate text-xs text-forest-600">{user.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-forest-900/15 px-3.5 py-2 text-xs font-bold text-forest-800 transition hover:bg-clay-100"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-900 px-4 py-3 text-sm font-bold text-cream-50 transition hover:bg-forest-800"
                >
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                  Sign in to shop
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
