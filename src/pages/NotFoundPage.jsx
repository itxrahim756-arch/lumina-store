import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      <span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.75rem] bg-forest-900 text-sun-300">
        <Compass className="h-8 w-8" aria-hidden="true" />
      </span>
      <p className="mt-7 text-[11px] font-extrabold uppercase tracking-[0.18em] text-clay-600">
        404 — page not found
      </p>
      <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-forest-950 sm:text-5xl">
        This aisle doesn’t exist.
      </h1>
      <p className="mx-auto mt-4 max-w-md text-base leading-7 text-forest-800/65">
        The page you were looking for may have moved. Let’s get you back to something lovely.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-forest-900 px-6 py-3.5 text-sm font-bold text-cream-50 shadow-card transition hover:bg-forest-800"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to the storefront
      </Link>
    </div>
  );
}
