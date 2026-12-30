const TONES = {
  blue: 'border-blue-400/25 bg-blue-500/10 text-blue-200',
  cyan: 'border-cyan-400/25 bg-cyan-500/10 text-cyan-200',
  violet: 'border-violet-400/25 bg-violet-500/10 text-violet-200',
  emerald: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200',
  amber: 'border-amber-400/25 bg-amber-500/10 text-amber-200',
  rose: 'border-rose-400/25 bg-rose-500/10 text-rose-200',
  slate: 'border-white/10 bg-white/[0.05] text-slate-300',
};

export default function Badge({ tone = 'slate', className = '', children, ...rest }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5 ${TONES[tone] || TONES.slate} ${className}`}
      {...rest}
    >
      {children}
    </span>
  );
}
