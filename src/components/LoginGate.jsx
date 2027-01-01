import { ArrowRight, LockKeyhole } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { isSupabaseConfigured } from '../lib/supabase.js';

export default function LoginGate({
  eyebrow = 'One quick step',
  title = 'Sign in to continue.',
  description = 'Tell us your name and email to keep going. No password needed — this demo keeps your profile in this browser.',
  note = isSupabaseConfigured
    ? 'Use the email and password for your account.'
    : 'No password. No verification. Just your name and email.',
}) {
  const { openLogin } = useAuth();

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6 lg:py-24">
      <div className="rounded-[2.5rem] border border-forest-900/8 bg-white/70 px-6 py-12 text-center shadow-card sm:px-12">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.75rem] bg-forest-900 text-sun-300">
          <LockKeyhole className="h-8 w-8" aria-hidden="true" />
        </span>
        <p className="mt-7 text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
          {eyebrow}
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-forest-950 sm:text-4xl">
          {title}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-forest-700/70">{description}</p>
        <button
          type="button"
          onClick={openLogin}
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-forest-900 px-6 py-3.5 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800"
        >
          Sign in to continue
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="mt-4 text-xs font-medium text-forest-600">{note}</p>
      </div>
    </div>
  );
}
