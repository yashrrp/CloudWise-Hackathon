import { Link } from 'react-router-dom';
import { Compass, LayoutDashboard } from 'lucide-react';
import { buttonClass } from '../components/ui/Button';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-cyan-300">
        <Compass className="h-6 w-6" />
      </span>
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">This page does not exist</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
        The address may be typed wrong, or the page may have moved. Saved scenarios use the address /scenario/&lt;id&gt;; open Reports and History to
        find yours.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to="/" className={buttonClass('primary', 'md')}>
          <LayoutDashboard className="h-4 w-4" /> Back to Dashboard
        </Link>
        <Link to="/reports" className={buttonClass('secondary', 'md')}>
          View saved scenarios
        </Link>
      </div>
    </div>
  );
}
