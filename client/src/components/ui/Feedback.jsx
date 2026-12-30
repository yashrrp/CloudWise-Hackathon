import { AlertTriangle, CheckCircle2, Info, Loader2, RefreshCw } from 'lucide-react';
import { buttonClass } from './Button';

export function Spinner({ className = 'h-4 w-4' }) {
  return <Loader2 className={`${className} animate-spin`} />;
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-white/[0.06] ${className}`} />;
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-400">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function ErrorAlert({ title = 'Could not load this data', message, onRetry, retryLabel = 'Try again', className = '' }) {
  return (
    <div
      role="alert"
      className={`flex flex-col gap-3 rounded-2xl border border-rose-400/25 bg-rose-500/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
        <div>
          <p className="text-sm font-semibold text-rose-100">{title}</p>
          {message ? <p className="mt-0.5 text-sm leading-relaxed text-rose-200/80">{message}</p> : null}
        </div>
      </div>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={buttonClass('secondary', 'sm', 'shrink-0')}>
          <RefreshCw className="h-3.5 w-3.5" />
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}

export function InfoNote({ children, tone = 'info', className = '' }) {
  const tones = {
    info: 'border-cyan-400/20 bg-cyan-500/[0.06] text-cyan-100',
    success: 'border-emerald-400/20 bg-emerald-500/[0.06] text-emerald-100',
    warn: 'border-amber-400/25 bg-amber-500/[0.07] text-amber-100',
  };
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'warn' ? AlertTriangle : Info;
  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed ${tones[tone] || tones.info} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.02] px-6 py-12 text-center ${className}`}
    >
      {Icon ? (
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-cyan-300">
          <Icon className="h-5 w-5" />
        </span>
      ) : null}
      <h3 className="text-base font-semibold text-white">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ScoreBar({ label, value, max, recommended = false, tone = 'blue' }) {
  const width = max > 0 ? Math.max(0, Math.min(100, (Math.max(0, value) / max) * 100)) : 0;
  const bar = tone === 'violet' ? 'bg-violet-500' : tone === 'cyan' ? 'bg-cyan-400' : 'bg-blue-500';
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
        <span className={recommended ? 'font-semibold text-white' : 'text-slate-400'}>
          {label}
          {recommended ? ' · recommended' : ''}
        </span>
        <span className="tabular-nums text-slate-400">{value} pts</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${recommended ? bar : 'bg-slate-600'}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
