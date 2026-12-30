const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Format a rupee amount: whole rupees when possible, paise when present. */
export function formatINR(value, options = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  if (options.decimals === 2) return inr2.format(n);
  if (options.decimals === 0) return inr0.format(Math.round(n));
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? inr0.format(rounded) : inr2.format(rounded);
}

export function formatNumber(value, options = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: options.decimals ?? 2 }).format(n);
}

/** Short rupee labels for chart axes: ₹9.2k, ₹1.2L, ₹1.1Cr. */
export function formatCompactINR(value) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(abs >= 1e8 ? 0 : 1)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(abs >= 1e6 ? 0 : 1)}L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

export function formatPct(value, decimals = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return `${n.toFixed(decimals)}%`;
}

export function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatHour(hour) {
  return `${String(((hour % 24) + 24) % 24).padStart(2, '0')}:00`;
}
