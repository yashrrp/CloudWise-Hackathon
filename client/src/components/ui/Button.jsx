import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-blue-500 text-white shadow-glow hover:bg-blue-400 disabled:bg-blue-500/40 disabled:shadow-none',
  secondary: 'border border-white/[0.09] bg-white/[0.05] text-slate-100 hover:bg-white/[0.09]',
  ghost: 'text-slate-300 hover:bg-white/[0.06] hover:text-white',
  danger: 'bg-rose-500/90 text-white hover:bg-rose-500',
  outline: 'border border-blue-400/30 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20',
};

const SIZES = {
  sm: 'gap-1.5 rounded-lg px-3 py-1.5 text-xs',
  md: 'gap-2 rounded-xl px-4 py-2.5 text-sm',
  lg: 'gap-2 rounded-xl px-5 py-3 text-sm',
};

export function buttonClass(variant = 'primary', size = 'md', extra = '') {
  return [
    'inline-flex items-center justify-center font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 disabled:cursor-not-allowed disabled:opacity-60',
    VARIANTS[variant] || VARIANTS.primary,
    SIZES[size] || SIZES.md,
    extra,
  ].join(' ');
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading ? (
        <Loader2 className={size === 'sm' ? 'h-3.5 w-3.5 animate-spin' : 'h-4 w-4 animate-spin'} />
      ) : Icon ? (
        <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      ) : null}
      {children}
    </button>
  );
}
