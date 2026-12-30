import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Calculator,
  Cloud,
  FileBarChart2,
  GitCompareArrows,
  LayoutDashboard,
  ListChecks,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Network,
  RefreshCw,
  Settings,
  Sparkles,
  UserCircle2,
  X,
} from 'lucide-react';
import useBackendHealth from '../hooks/useBackendHealth';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    label: 'Advisors',
    items: [
      { to: '/advisor', label: 'Cloud Advisor', icon: Sparkles },
      { to: '/deployment', label: 'Deployment Advisor', icon: Network },
      { to: '/how-we-decide', label: 'How we decide', icon: ListChecks },
    ],
  },
  {
    label: 'Tools',
    items: [
      { to: '/calculator', label: 'Cost Calculator', icon: Calculator },
      { to: '/simulator', label: 'Scaling Simulator', icon: Activity },
    ],
  },
  {
    label: 'Data',
    items: [
      { to: '/reports', label: 'Reports & History', icon: FileBarChart2 },
      { to: '/compare', label: 'Compare Scenarios', icon: GitCompareArrows },
    ],
  },
  {
    label: 'Reference',
    items: [
      { to: '/concepts', label: 'Cloud Concepts', icon: BookOpen },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

function pageTitle(pathname) {
  if (pathname === '/') return 'Dashboard';
  if (pathname.startsWith('/scenario/')) return 'Saved Scenario';
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (pathname === item.to || pathname.startsWith(`${item.to}/`)) return item.label;
    }
  }
  return 'CloudWise';
}

function SidebarContent({ onNavigate, user, onLogout }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-cyan-400 to-violet-500 text-white shadow-glow">
            <Cloud className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-base font-semibold tracking-tight text-white">CloudWise</span>
            <span className="block text-[11px] font-medium text-slate-500">ABES Cloud Advisor</span>
          </span>
        </Link>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600">
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-blue-500/[0.12] text-white ring-1 ring-inset ring-blue-400/20'
                        : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-cyan-300' : 'text-slate-500 group-hover:text-slate-300'}`} />
                      {item.label}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="mx-3 mb-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
        <p className="text-xs font-semibold text-slate-200">Problem 2 · CloudWise</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          ABES Cloud is a fictional provider. All costs and simulations are simulated.
        </p>
      </div>

      {user ? (
        <div className="mx-3 mb-4 flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0B1428] px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <UserCircle2 className="h-5 w-5 shrink-0 text-cyan-300" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-100">{user.name}</p>
              <p className="truncate text-[10px] text-slate-500">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg border border-white/[0.08] p-1.5 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="mx-3 mb-4">
          <Link
            to="/login"
            onClick={onNavigate}
            className="flex items-center justify-center gap-2 rounded-xl border border-blue-400/30 bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/20"
          >
            <LogIn className="h-3.5 w-3.5" /> Sign in
          </Link>
        </div>
      )}
    </div>
  );
}

function HealthPill({ health }) {
  const { status, data, waking, latencyMs, refresh } = health;
  const base = 'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition';
  if (waking || status === 'checking') {
    return (
      <span className={`${base} border-cyan-400/25 bg-cyan-500/10 text-cyan-100`} title="Contacting GET /health">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        {waking ? 'Waking API…' : 'Checking API'}
      </span>
    );
  }
  if (status === 'online') {
    const commit = data?.commit && data.commit !== 'unknown' ? ` · ${data.commit}` : '';
    return (
      <button
        type="button"
        onClick={refresh}
        className={`${base} border-emerald-400/25 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/15`}
        title={`GET /health is online${latencyMs ? ` (${latencyMs} ms)` : ''} · database: ${data?.database || 'unknown'} · click to re-check`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        <span className="max-w-[180px] truncate">API online{commit}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={refresh}
      className={`${base} border-rose-400/25 bg-rose-500/10 text-rose-100 hover:bg-rose-500/15`}
      title="GET /health did not respond. Click to retry."
    >
      <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
      API offline · retry
    </button>
  );
}

export default function DashboardLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const health = useBackendHealth();
  const auth = useAuth();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    auth.logout();
    setMobileOpen(false);
    toast.info('Signed out of CloudWise.');
    navigate('/login', { replace: true });
  };

  const title = pageTitle(location.pathname);

  return (
    <div className="min-h-screen bg-[#050914] text-slate-200">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.16),transparent_62%)]"
      />

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-white/[0.06] bg-[#070D1C]/95 lg:flex">
        <SidebarContent user={auth.user} onLogout={handleLogout} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[280px] flex-col border-r border-white/[0.08] bg-[#070D1C] shadow-2xl animate-fade">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-5 rounded-lg border border-white/[0.08] p-2 text-slate-300"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} user={auth.user} onLogout={handleLogout} />
          </aside>
        </div>
      ) : null}

      <div className="relative z-10 lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#050914]/85 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-white/[0.08] p-2 text-slate-300 transition hover:bg-white/[0.06] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{title}</p>
                <p className="hidden text-[11px] text-slate-500 sm:block">ABES Cloud · simulated costs · Problem 2</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <HealthPill health={health} />
              {auth.user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200 sm:inline-flex"
                  title={`Signed in as ${auth.user.email} — click to sign out`}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-200 transition hover:bg-blue-500/20"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign in
                </Link>
              )}
            </div>
          </div>

          {health.waking ? (
            <div className="border-t border-cyan-400/15 bg-cyan-500/[0.06] px-4 py-2 text-xs text-cyan-100 sm:px-6 lg:px-8">
              The free backend sleeps after 15 minutes idle. It can take up to a minute to wake — your request will continue automatically.
            </div>
          ) : null}
          {health.status === 'offline' && !health.waking ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rose-400/15 bg-rose-500/[0.07] px-4 py-2 text-xs text-rose-100 sm:px-6 lg:px-8">
              <span>
                Cannot reach the API right now. The free service may be waking up, or the backend is not running.
              </span>
              <button
                type="button"
                onClick={health.refresh}
                className="inline-flex items-center gap-1.5 rounded-md border border-rose-300/30 px-2 py-1 font-medium hover:bg-rose-500/10"
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
            </div>
          ) : null}
        </header>

        <main className="bg-grid min-h-[calc(100vh-4rem)]">
          <div key={location.pathname} className="mx-auto w-full max-w-[1400px] animate-rise px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
