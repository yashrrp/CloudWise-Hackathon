export default function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter }) {
  if (!active || !payload || payload.length === 0) return null;
  const title = labelFormatter ? labelFormatter(label, payload) : label;

  return (
    <div className="min-w-[170px] rounded-xl border border-white/10 bg-[#0B1428]/95 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur">
      {title !== undefined && title !== null ? <p className="mb-1.5 font-semibold text-slate-200">{title}</p> : null}
      <div className="space-y-1">
        {payload
          .filter((entry) => entry.value !== null && entry.value !== undefined && !Number.isNaN(entry.value))
          .map((entry, index) => (
            <div key={`${entry.dataKey}-${index}`} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2 text-slate-400">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: entry.color || entry.payload?.fill || '#94A3B8' }}
                />
                {entry.name}
              </span>
              <span className="font-semibold tabular-nums text-slate-100">
                {valueFormatter ? valueFormatter(entry.value, entry) : entry.value}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
