import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Info, Mail, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useBackdropDismiss, useEscapeKey, useLockBodyScroll } from '../lib/hooks.js';
import { isEmail } from '../lib/format.js';

export default function LoginModal() {
  const { loginOpen, closeLogin, signIn } = useAuth();
  const { settings } = useSettings();
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const nameRef = useRef(null);

  useLockBodyScroll(loginOpen);
  useEscapeKey(loginOpen, closeLogin);
  const backdropDismiss = useBackdropDismiss(loginOpen, closeLogin);

  useEffect(() => {
    if (!loginOpen) return;
    setName('');
    setEmail('');
    setErrors({});
    const timer = window.setTimeout(() => nameRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [loginOpen]);

  if (!loginOpen) return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (name.trim().length < 2) nextErrors.name = 'Please enter your name (at least 2 characters).';
    if (!isEmail(email)) nextErrors.email = 'Please enter a valid email address.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    signIn({ name: name.trim(), email: email.trim() });
    toast(`Welcome, ${name.trim().split(' ')[0]}! You're signed in.`);
  };

  return (
    <div
      className="fade-enter fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-forest-950/55 p-4 backdrop-blur-sm"
      {...backdropDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        className="modal-enter relative w-full max-w-md rounded-[2rem] border border-white/70 bg-cream-50 p-6 shadow-lift sm:p-8"
      >
        <button
          type="button"
          onClick={closeLogin}
          aria-label="Close sign in"
          className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/70 text-forest-700 transition hover:bg-forest-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-900 text-sun-300">
          <UserRound className="h-6 w-6" aria-hidden="true" />
        </div>

        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
          Welcome to {settings.storeName || 'Lumina'}
        </p>
        <h2 id="login-title" className="mt-2 font-display text-3xl font-semibold leading-tight text-forest-950">
          Let’s make this yours.
        </h2>
        <p className="mt-3 text-sm leading-6 text-forest-700/75">
          Tell us who you are and we’ll keep your cart, orders and dashboard ready for you.
        </p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
          <div>
            <label htmlFor="login-name" className="mb-1.5 block text-xs font-bold text-forest-800">
              Your name
            </label>
            <div className="relative">
              <UserRound
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-500"
                aria-hidden="true"
              />
              <input
                ref={nameRef}
                id="login-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Alex Morgan"
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'login-name-error' : undefined}
                className="field-input pl-11"
              />
            </div>
            {errors.name && (
              <p id="login-name-error" className="mt-1.5 text-xs font-semibold text-clay-700">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-bold text-forest-800">
              Email address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-500"
                aria-hidden="true"
              />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                className="field-input pl-11"
              />
            </div>
            {errors.email && (
              <p id="login-email-error" className="mt-1.5 text-xs font-semibold text-clay-700">
                {errors.email}
              </p>
            )}
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl bg-sun-100/80 px-3.5 py-3 text-xs leading-5 text-forest-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-clay-600" aria-hidden="true" />
            <p>
              <span className="font-bold">No password needed.</span> This is a demo sign-in — your
              profile is stored in this browser only and is not a secure account.
            </p>
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-900 px-5 py-3.5 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800"
          >
            Continue to shopping
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
