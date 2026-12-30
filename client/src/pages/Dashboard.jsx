import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Cloud,
  Database,
  FileBarChart2,
  IndianRupee,
  Layers,
  Network,
  Play,
  Server,
  Sparkles,
  TrendingDown,
  Zap,
} from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import { buttonClass } from '../components/ui/Button';
import { EmptyState, ErrorAlert, PageHeader, Skeleton } from '../components/ui/Feedback';
import { estimateCost, getErrorMessage, getRates, listReports } from '../services/api';
import { DASHBOARD_WORKLOAD } from '../utils/constants';
import { formatDate, formatINR, formatNumber } from '../utils/format';

const TOOLS = [
  {
    to: '/advisor',
    title: 'Service Model Advisor',
    description: 'Answer eight questions and get IaaS, PaaS or SaaS with a reason built from your inputs.',
    icon: Sparkles,
    accent: 'text-cyan-300',
  },
  {
    to: '/deployment',
    title: 'Deployment Model Advisor',
    description: 'Pick Public, Private, Hybrid or Community cloud from security, budget and data rules.',
    icon: Network,
    accent: 'text-blue-300',
  },
  {
    to: '/calculator',
    title: 'Cost Calculator',
    description: 'Compare on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise on the ABES Cloud rate card.',
    icon: Calculator,
    accent: 'text-violet-300',
  },
  {
    to: '/simulator',
    title: 'Auto-Scaling Simulator',
    description: 'Simulate 24 hours of elasticity: scale-out delay, SLA breaches and money saved.',
    icon: Activity,
    accent: 'text-emerald-300',
  },
];

const ARCHITECTURE = [
  { title: 'React frontend', subtitle: 'Vercel (static hosting)', icon: Cloud },
  { title: 'Express REST API', subtitle: 'Render (free web service)', icon: Server },
  { title: 'Business logic', subtitle: 'Advisors · cost engine · scaling engine', icon: Zap },
  { title: 'MongoDB Atlas', subtitle: 'Saved scenarios (free M0)', icon: Database },
];

export default function Dashboard() {
  const [quick, setQuick] = useState(null);
  const [quickLoading, setQuickLoading] = useState(true);
  const [quickError, setQuickError] = useState(null);

  const [rates, setRates] = useState(null);
  const [ratesError, setRatesError] = useState(null);

  const [reportsData, setReportsData] = useState(null);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [reportsError, setReportsError] = useState(null);

  const loadQuick = useCallback(async () => {
    setQuickLoading(true);
    setQuickError(null);
    try {
      const data = await estimateCost(DASHBOARD_WORKLOAD);
      setQuick(data);
    } catch (error) {
      setQuickError(getErrorMessage(error));
    } finally {
      setQuickLoading(false);
    }
  }, []);

  const loadRates = useCallback(async () => {
    setRatesError(null);
    try {
      const data = await getRates();
      setRates(data);
    } catch (error) {
      setRatesError(getErrorMessage(error));
    }
  }, []);

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    setReportsError(null);
    try {
      const data = await listReports({ limit: 5 });
      setReportsData(data);
    } catch (error) {
      setReportsError(getErrorMessage(error));
    } finally {
      setReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuick();
    loadRates();
    loadReports();
  }, [loadQuick, loadRates, loadReports]);

  const cheapest = quick?.summary?.cheapestSuitable;
  const iaasOption = quick?.options?.find((option) => option.id === 'iaas-ondemand');
  const peakRps = quick?.workload ? Math.max(...quick.workload.traffic) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="CloudWise helps an ABES incubation-cell startup choose a service model, a deployment model and the cheapest suitable ABES Cloud plan, then tests elasticity over 24 hours."
        actions={
          <>
            <Link to="/calculator" className={buttonClass('primary', 'md')}>
              <Calculator className="h-4 w-4" /> New estimate
            </Link>
            <Link to="/simulator" className={buttonClass('secondary', 'md')}>
              <Play className="h-4 w-4" /> Run simulation
            </Link>
          </>
        }
      />

      {/* Live quick estimate */}
      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Live quick estimate</h2>
            <p className="mt-1 text-xs text-slate-500">
              College ERP template · 800 users · 100 GB storage · 50 GB data out · no OS-level control · public cloud allowed
            </p>
          </div>
          <Link to="/calculator" className="text-xs font-medium text-cyan-300 hover:text-cyan-200">
            Adjust in the calculator <ArrowUpRight className="ml-0.5 inline h-3.5 w-3.5" />
          </Link>
        </div>

        {quickError ? (
          <ErrorAlert
            title="Quick estimate could not be calculated"
            message={quickError}
            onRetry={loadQuick}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Cheapest suitable option"
              loading={quickLoading}
              value={cheapest ? cheapest.name : '—'}
              hint={cheapest ? cheapest.detail : 'Calculated by the backend cost engine'}
              icon={CheckCircle2}
              accent="emerald"
              badge={cheapest ? <Badge tone="emerald">Meets every requirement</Badge> : null}
            />
            <StatCard
              label="Estimated monthly cost"
              loading={quickLoading}
              value={cheapest ? formatINR(cheapest.totalMonthly) : '—'}
              hint={cheapest ? `${formatINR(cheapest.dailyCost)} per day over a 30-day month` : 'Includes compute, storage and transfer'}
              icon={IndianRupee}
              accent="blue"
            />
            <StatCard
              label="Cheapest overall"
              loading={quickLoading}
              value={quick?.summary?.cheapestOverall ? formatINR(quick.summary.cheapestOverall.totalMonthly) : '—'}
              hint={quick?.summary?.cheapestOverall ? quick.summary.cheapestOverall.name : 'Before requirement checks'}
              icon={TrendingDown}
              accent="violet"
            />
            <StatCard
              label="Peak IaaS instances needed"
              loading={quickLoading}
              value={iaasOption ? `${iaasOption.breakdown.peakInstances} × ${iaasOption.breakdown.vmSize?.replace('IaaS VM ', '') || 'VM'}` : '—'}
              hint={quick ? `Peak traffic ${formatNumber(peakRps)} req/s at the 70% target utilisation` : 'IaaS on-demand sizing'}
              icon={Layers}
              accent="cyan"
            />
          </div>
        )}
      </section>

      {/* Tools */}
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">Your toolkit</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {TOOLS.map((tool) => (
            <Link
              key={tool.to}
              to={tool.to}
              className="group flex flex-col rounded-2xl border border-white/[0.07] bg-[#0B1428]/80 p-5 shadow-card transition hover:-translate-y-0.5 hover:border-blue-400/30 hover:bg-[#0E1A33]"
            >
              <div className="flex items-center justify-between">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] ${tool.accent}`}>
                  <tool.icon className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-cyan-300" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-white">{tool.title}</h3>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-400">{tool.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-5">
        {/* Recent scenarios */}
        <Card className="xl:col-span-3">
          <CardHeader
            icon={FileBarChart2}
            title="Recent saved scenarios"
            subtitle="Saved in the cloud database, each with its own shareable URL."
            action={
              <Link to="/reports" className={buttonClass('secondary', 'sm')}>
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="px-5 pb-5 pt-4 sm:px-6">
            {reportsLoading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((row) => (
                  <Skeleton key={row} className="h-16 w-full" />
                ))}
              </div>
            ) : reportsError ? (
              <ErrorAlert title="Could not load saved scenarios" message={reportsError} onRetry={loadReports} />
            ) : !reportsData || reportsData.reports.length === 0 ? (
              <EmptyState
                icon={FileBarChart2}
                title="No saved scenarios yet"
                description="Calculate a workload, then save it to store the cost breakdown and optional simulation in MongoDB. You can share the link and compare two scenarios side by side."
                action={
                  <Link to="/calculator" className={buttonClass('primary', 'sm')}>
                    <Calculator className="h-3.5 w-3.5" /> Open the cost calculator
                  </Link>
                }
                className="py-8"
              />
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {reportsData.reports.map((report) => (
                  <li key={report.id}>
                    <Link
                      to={`/scenario/${report.id}`}
                      className="-mx-2 flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-3 transition hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-100">{report.name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDate(report.createdAt)} · {formatNumber(report.workload.users)} users · peak{' '}
                          {formatNumber(report.workload.peakRps)} req/s
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {report.simulation ? <Badge tone="cyan">Simulation</Badge> : null}
                        <span className="text-sm font-semibold tabular-nums text-white">
                          {report.cheapestSuitable ? formatINR(report.cheapestSuitable.totalMonthly) : '—'}
                          <span className="ml-1 text-xs font-normal text-slate-500">/mo</span>
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        {/* Rate card */}
        <Card className="xl:col-span-2">
          <CardHeader
            icon={IndianRupee}
            title="ABES Cloud rate card"
            subtitle="The fictional provider used for every calculation."
            action={<Badge tone="violet">{rates?.version || 'ABES Cloud'}</Badge>}
          />
          <div className="px-5 pb-5 pt-4 sm:px-6">
            {ratesError ? (
              <ErrorAlert title="Could not load the rate card" message={ratesError} onRetry={loadRates} />
            ) : !rates ? (
              <div className="space-y-2">
                {[0, 1, 2, 3, 4].map((row) => (
                  <Skeleton key={row} className="h-8 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <dl className="divide-y divide-white/[0.05] text-sm">
                  {[
                    ['IaaS VM Small (2 vCPU, 4 GB)', `${formatINR(rates.rateCard.compute.iaas[0].hourlyRate)}/h · 100 req/s`],
                    ['IaaS VM Medium (4 vCPU, 8 GB)', `${formatINR(rates.rateCard.compute.iaas[1].hourlyRate)}/h · 200 req/s`],
                    ['IaaS VM Large (8 vCPU, 16 GB)', `${formatINR(rates.rateCard.compute.iaas[2].hourlyRate)}/h · 400 req/s`],
                    ['Reserved IaaS (any size)', '40% off · all 720 h billed'],
                    ['PaaS app instance', `${formatINR(rates.rateCard.compute.paas.hourlyRate)}/h · 150 req/s`],
                    ['SaaS subscription', `${formatINR(rates.rateCard.compute.saas.perUserPerMonth)}/user/month · unlimited`],
                    ['On-premise server (= VM Large)', `${formatINR(rates.rateCard.compute.onPremise.oneTimeCost)} / 36 mo + ${formatINR(rates.rateCard.compute.onPremise.monthlyUpkeep)}/mo`],
                    ['Storage', `${formatINR(rates.rateCard.storagePerGBMonth)} per GB-month`],
                    ['Data transfer out', `${formatINR(rates.rateCard.dataTransferPerGB)} per GB`],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-3 py-2">
                      <dt className="text-xs text-slate-400">{label}</dt>
                      <dd className="shrink-0 text-right text-xs font-medium tabular-nums text-slate-200">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
                  <Badge tone="blue">Target utilisation 70%</Badge>
                  <Badge tone="blue">Min 1 instance every hour</Badge>
                  <Badge tone="blue">Scale-up delay 1 hour</Badge>
                  <Badge tone="slate">30-day month · 720 h</Badge>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Architecture */}
      <Card>
        <CardHeader
          icon={Server}
          title="How the system fits together"
          subtitle="A stateless three-tier app: the React frontend only talks to the Express REST API, which owns every calculation and the database."
        />
        <div className="grid gap-3 px-5 pb-5 pt-4 sm:px-6 lg:grid-cols-4">
          {ARCHITECTURE.map((layer, index) => (
            <div key={layer.title} className="relative rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-cyan-300">
                  <layer.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{layer.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{layer.subtitle}</p>
                </div>
              </div>
              {index < ARCHITECTURE.length - 1 ? (
                <ArrowRight className="absolute -right-4 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-slate-600 lg:block" />
              ) : null}
            </div>
          ))}
        </div>
        <p className="px-5 pb-5 text-xs leading-relaxed text-slate-500 sm:px-6">
          Service model per layer: the frontend uses Vercel (SaaS-style hosting), the API runs on Render (PaaS-style runtime), and MongoDB Atlas
          provides the managed database (DBaaS). The calculators themselves use the ABES Cloud IaaS, PaaS and SaaS prices as simulated examples.
        </p>
      </Card>
    </div>
  );
}
