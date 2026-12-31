import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext.jsx';

export default function Logo({ light = false, onClick }) {
  const { settings } = useSettings();
  const storeName = settings.storeName || 'Lumina';

  return (
    <Link
      to="/"
      onClick={onClick}
      aria-label={`${storeName} home`}
      className="group inline-flex shrink-0 items-center gap-2.5"
    >
      <span
        className={`grid h-10 w-10 place-items-center rounded-2xl transition-transform duration-300 group-hover:-rotate-6 ${
          light ? 'bg-cream-50 text-forest-900' : 'bg-forest-900 text-sun-300'
        }`}
      >
        <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span
        className={`font-display text-[1.65rem] font-semibold leading-none tracking-tight ${
          light ? 'text-cream-50' : 'text-forest-950'
        }`}
      >
        {storeName}
        <span className="text-clay-400">.</span>
      </span>
    </Link>
  );
}
