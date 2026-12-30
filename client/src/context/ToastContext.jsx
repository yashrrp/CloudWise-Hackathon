import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

const TONES = {
  success: { icon: CheckCircle2, ring: 'border-emerald-400/30', iconColor: 'text-emerald-400' },
  error: { icon: AlertTriangle, ring: 'border-rose-400/30', iconColor: 'text-rose-400' },
  info: { icon: Info, ring: 'border-cyan-400/30', iconColor: 'text-cyan-400' },
};

function ToastItem({ toast, onDismiss }) {
  const tone = TONES[toast.tone] || TONES.info;
  const Icon = tone.icon;
  return (
    <div
      role="status"
      className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${tone.ring} bg-[#0B1428]/95 px-4 py-3 text-sm text-slate-100 shadow-card backdrop-blur animate-rise`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone.iconColor}`} />
      <div className="min-w-0 flex-1">
        {toast.title ? <p className="font-semibold text-white">{toast.title}</p> : null}
        <p className="leading-snug text-slate-300">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="rounded-md p-0.5 text-slate-500 transition hover:bg-white/10 hover:text-white"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (message, options = {}) => {
      const id = (idRef.current += 1);
      const toast = { id, message, tone: options.tone || 'success', title: options.title };
      setToasts((list) => [...list.slice(-2), toast]);
      window.setTimeout(() => dismiss(id), options.duration || 4500);
      return id;
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      push,
      success: (message, options) => push(message, { ...options, tone: 'success' }),
      error: (message, options) => push(message, { ...options, tone: 'error' }),
      info: (message, options) => push(message, { ...options, tone: 'info' }),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={() => dismiss(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
