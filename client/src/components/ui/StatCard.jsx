import Card from './Card';

const ACCENTS = {
  blue: 'border-blue-400/20 bg-blue-500/10 text-blue-300',
  cyan: 'border-cyan-400/20 bg-cyan-500/10 text-cyan-300',
  violet: 'border-violet-400/20 bg-violet-500/10 text-violet-300',
  emerald: 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300',
  amber: 'border-amber-400/20 bg-amber-500/10 text-amber-300',
  rose: 'border-rose-400/20 bg-rose-500/10 text-rose-300',
};

export default function StatCard({ label, value, hint, icon: Icon, accent = 'blue', badge, loading = false }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
        {Icon ? (
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${ACCENTS[accent] || ACCENTS.blue}`}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      {loading ? (
        <div className="mt-3 h-7 w-28 animate-pulse rounded-lg bg-white/[0.07]" />
      ) : (
        <p className="mt-2 break-words text-2xl font-semibold tracking-tight tabular-nums text-white">{value}</p>
      )}
      {badge ? <div className="mt-2">{badge}</div> : null}
      {hint && !loading ? <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{hint}</p> : null}
    </Card>
  );
}
