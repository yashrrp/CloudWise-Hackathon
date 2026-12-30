import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Calculator,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Field, Input } from '../components/ui/Form';
import { ErrorAlert } from '../components/ui/Feedback';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useBackendHealth from '../hooks/useBackendHealth';
import { getErrorMessage } from '../services/api';

const EVALUATOR_CREDENTIALS = {
  email: 'evaluator@abes.ac.in',
  password: 'cloudwise2026',
};

const STARTUP_CREDENTIALS = {
  email: 'startup@abes.ac.in',
  password: 'abes2026',
};

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: 'Service & Deployment Advisors',
    text: 'IaaS / PaaS / SaaS and Public / Private / Hybrid / Community with 44 transparent rules.',
  },
  {
    icon: Calculator,
    title: 'ABES Cloud Cost Calculator',
    text: 'Compares 5 options over a 30-day month with mixed-plan and break-even analysis.',
  },
  {
    icon: Activity,
    title: '24-Hour Auto-Scaling Simulator',
    text: 'Deterministic elasticity run showing money saved, waste avoided and SLA breach hours.',
  },
];

export default function Login() {
  const auth = useAuth();
  const toast = useToast();
  const health = useBackendHealth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTo = location.state?.from || '/';

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (auth.isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);

    if (mode === 'register' && !name.trim()) {
      setError('Enter your full name to create an account.');
      return;
    }
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const signedIn =
        mode === 'register'
          ? await auth.register({ name: name.trim(), email: email.trim(), password })
          : await auth.login({ email: email.trim(), password });
      toast.success(`Signed in as ${signedIn.name}.`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (creds, label) => {
    setMode('login');
    setEmail(creds.email);
    setPassword(creds.password);
    setError(null);
    setSubmitting(true);
    try {
      const signedIn = await auth.login(creds);
      toast.success(`Signed in as ${signedIn.name} (${label}).`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#050914] text-slate-200">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-96 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.18),transparent_62%)]"
      />
      <div className="bg-grid relative z-10 flex min-h-screen flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
        {/* Top bar */}
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-cyan-400 to-violet-500 text-white shadow-glow">
              <Cloud className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-semibold tracking-tight text-white">CloudWise</p>
              <p className="text-[11px] font-medium text-slate-500">ABES Cloud Service-Model &amp; Cost Advisor</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {health.waking || health.status === 'checking' ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-100">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {health.waking ? 'Waking API…' : 'Checking API'}
              </span>
            ) : health.status === 'online' ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                API online
              </span>
            ) : (
              <button
                type="button"
                onClick={health.refresh}
                className="inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/15"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                API offline · retry
              </button>
            )}
          </div>
        </header>

        {/* Main 2-column content */}
        <main className="mx-auto my-8 grid w-full max-w-5xl items-center gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,440px)]">
          {/* Left column: overview & evaluator credentials */}
          <div className="space-y-6">
            <div>
              <Badge tone="blue">Problem 2 · ABES Cloud Hackathon 2026</Badge>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Decide how to run your startup workload on the cloud.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400">
                Sign in to access the advisors, the ABES Cloud cost calculator, the 24-hour auto-scaling simulator, saved MongoDB
                scenarios and PDF/CSV reports.
              </p>
            </div>

            <div className="space-y-3">
              {HIGHLIGHTS.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/[0.06] bg-[#0B1428]/60 p-4"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-cyan-300">
                    <item.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Evaluator test login box */}
            <Card className="border-cyan-400/20 bg-gradient-to-br from-cyan-500/[0.07] via-[#0B1428]/90 to-blue-500/[0.06] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-cyan-300" />
                  <h2 className="text-sm font-semibold text-white">Test login for evaluators</h2>
                </div>
                <Badge tone="cyan">1-click demo</Badge>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Use these credentials directly or click a button below to sign in right away.
              </p>
              <div className="mt-3 grid gap-2 rounded-xl border border-white/[0.07] bg-[#050914]/80 p-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-500">Evaluator email: </span>
                  <code className="font-mono text-cyan-200">{EVALUATOR_CREDENTIALS.email}</code>
                </div>
                <div>
                  <span className="text-slate-500">Password: </span>
                  <code className="font-mono text-cyan-200">{EVALUATOR_CREDENTIALS.password}</code>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  icon={ShieldCheck}
                  loading={submitting}
                  onClick={() => quickLogin(EVALUATOR_CREDENTIALS, 'Evaluator')}
                >
                  Sign in as Evaluator
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={CheckCircle2}
                  disabled={submitting}
                  onClick={() => quickLogin(STARTUP_CREDENTIALS, 'Startup demo')}
                >
                  Try Startup Demo
                </Button>
              </div>
            </Card>
          </div>

          {/* Right column: Sign In / Register card */}
          <Card className="p-6 sm:p-7">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-[#050914] p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  mode === 'login' ? 'bg-blue-500 text-white shadow-glow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" /> Sign in
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  mode === 'register' ? 'bg-blue-500 text-white shadow-glow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" /> Create account
              </button>
            </div>

            <div className="mt-5">
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {mode === 'login' ? 'Welcome back' : 'Create your CloudWise account'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {mode === 'login'
                  ? 'Sign in with your email and password, or use the evaluator credentials.'
                  : 'Register a free account for your ABES incubation startup or project.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {mode === 'register' ? (
                <Field label="Full name">
                  <Input
                    type="text"
                    autoComplete="name"
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g. Aarav Sharma"
                  />
                </Field>
              ) : null}

              <Field label="Email address">
                <Input
                  type="email"
                  autoComplete="email"
                  maxLength={120}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@abes.ac.in"
                />
              </Field>

              <Field
                label="Password"
                hint={mode === 'register' ? 'At least 6 characters.' : undefined}
              >
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={mode === 'register' ? 'Create a password' : 'Enter your password'}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>

              {error ? <ErrorAlert title="Authentication failed" message={error} /> : null}

              <Button
                type="submit"
                loading={submitting}
                icon={mode === 'login' ? LogIn : UserPlus}
                className="w-full"
                size="lg"
              >
                {mode === 'login' ? 'Sign in to CloudWise' : 'Create account & enter'}
              </Button>
            </form>

            <p className="mt-5 border-t border-white/[0.06] pt-4 text-center text-[11px] leading-relaxed text-slate-500">
              Stateless HMAC-signed session via <code className="text-slate-400">POST /api/auth/{mode}</code> · zero-cost free tier · all ABES Cloud costs are simulated.
            </p>
          </Card>
        </main>

        <footer className="mx-auto w-full max-w-5xl text-center text-xs text-slate-600">
          CloudWise · Fundamental Cloud Computing (25VA302) · ABES Engineering College
        </footer>
      </div>
    </div>
  );
}
