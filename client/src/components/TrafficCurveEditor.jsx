/**
 * Editor for the 24-hour traffic curve (requests per second for 00:00-23:00).
 * Controlled component: `traffic` is an array of 24 non-negative numbers.
 */
export default function TrafficCurveEditor({ traffic, onChange, disabled = false }) {
  const update = (index, raw) => {
    if (raw === '') {
      onChange(traffic.map((value, i) => (i === index ? 0 : value)));
      return;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    onChange(traffic.map((item, i) => (i === index ? Math.max(0, value) : item)));
  };

  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
      {traffic.map((value, hour) => (
        <label
          key={hour}
          className="rounded-lg border border-white/[0.06] bg-[#081020] px-2 py-1.5 transition focus-within:border-blue-400/60"
        >
          <span className="block text-[10px] font-medium tabular-nums text-slate-500">
            {String(hour).padStart(2, '0')}:00
          </span>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={value}
            disabled={disabled}
            onChange={(event) => update(hour, event.target.value)}
            aria-label={`Hour ${hour} requests per second`}
            className="w-full bg-transparent text-sm font-medium tabular-nums text-slate-100 outline-none disabled:opacity-50"
          />
        </label>
      ))}
    </div>
  );
}
