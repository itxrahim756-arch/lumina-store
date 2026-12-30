import { Link } from 'react-router-dom';
import { Check, ShieldCheck } from 'lucide-react';
import Logo from './Logo.jsx';

const DEMO_NOTES = [
  'Sign in with just a name and email',
  'Free shipping on orders over $75',
  'Payments are simulated for the demo',
  'Track every order from placed to delivered',
];

export default function Footer() {
  return (
    <footer className="mt-24 bg-forest-950 text-cream-100">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_0.7fr_1fr]">
          <div className="max-w-sm">
            <Logo light />
            <p className="mt-5 text-sm leading-7 text-cream-100/70">
              A little shop of everyday things, chosen for the way they make ordinary days feel
              a bit better.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-sun-300">
              <span className="h-1.5 w-1.5 rounded-full bg-sun-300" aria-hidden="true" />
              Curated essentials, always
            </div>
          </div>

          <div>
            <h2 className="font-sans text-xs font-extrabold uppercase tracking-[0.18em] text-cream-100/45">
              Explore
            </h2>
            <ul className="mt-5 space-y-3 text-sm font-semibold">
              <li>
                <Link to="/#shop" className="text-cream-100/80 transition hover:text-sun-300">
                  Shop all products
                </Link>
              </li>
              <li>
                <Link to="/orders" className="text-cream-100/80 transition hover:text-sun-300">
                  Track an order
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="text-cream-100/80 transition hover:text-sun-300">
                  Store dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-sans text-xs font-extrabold uppercase tracking-[0.18em] text-cream-100/45">
              Good to know
            </h2>
            <ul className="mt-5 space-y-3">
              {DEMO_NOTES.map((note) => (
                <li key={note} className="flex items-start gap-2.5 text-sm text-cream-100/75">
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-forest-700 text-sun-300">
                    <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {note}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-cream-100/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Lumina. A demo store built for browsing, carting and order tracking.</p>
          <p className="inline-flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Demo only — no real authentication or payments.
          </p>
        </div>
      </div>
    </footer>
  );
}
