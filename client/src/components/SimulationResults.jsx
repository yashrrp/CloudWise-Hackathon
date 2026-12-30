import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Cpu,
  Gauge,
  IndianRupee,
  Layers,
  TrendingDown,
  Zap,
} from 'lucide-react';
import Card, { CardHeader } from './ui/Card';
import StatCard from './ui/StatCard';
import Badge from './ui/Badge';
import { InfoNote } from './ui/Feedback';
import ChartTooltip from './ChartTooltip';
import { CHART_COLORS } from '../utils/constants';
import { formatCompactINR, formatINR, formatNumber, formatPct } from '../utils/format';

const axisTick = { fill: '#94A3B8', fontSize: 11 };

function TimelineStatus({ entry }) {
  if (entry.slaBreach) {
    return (
      <Badge tone="rose">{entry.breachCause === 'max-instances-cap' ? 'Breach · max cap' : 'Breach · delay'}</Badge>
    );
  }
  if (entry.scaledOut) return <Badge tone="cyan">Scaled out</Badge>;
  if (entry.scaledIn) return <Badge tone="violet">Scaled in</Badge>;
  return <Badge tone="emerald">OK</Badge>;
}

/**
 * Full presentation of a 24-hour simulation from POST /api/scaling/simulate.
 * Used by the Scaling Simulator page and saved Scenario pages.
 */
export default function SimulationResults({ simulation }) {
  const { timeline, summary, events, slaBreachHours, instanceType, policy, findings, notes } = simulation;
  const breachPoints = timeline.map((entry) => ({
    ...entry,
    breachMarker: entry.slaBreach ? entry.cpuUtilisationPct : null,
  }));
  const savedPositive = summary.moneySavedDaily >= 0;

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          label="Total simulated cost (24 h)"
          value={formatINR(summary.totalSimulatedCost)}
          hint={`Fixed-for-peak plan: ${formatINR(summary.fixedCostDaily)}`}
          icon={IndianRupee}
          accent="blue"
        />
        <StatCard
          label="Money saved by scaling"
          value={`${savedPositive ? '' : '−'}${formatINR(Math.abs(summary.moneySavedDaily))}`}
          hint={
            savedPositive
              ? `${formatPct(summary.moneySavedPct)} less than fixed provisioning`
              : 'Scaling cost more than the fixed plan in this run'
          }
          icon={TrendingDown}
          accent={savedPositive ? 'emerald' : 'amber'}
        />
        <StatCard
          label="Over-provisioning waste (fixed plan)"
          value={formatPct(summary.overProvisioningWastePct)}
          hint="Unused capacity a fixed-for-peak plan carries; scaling avoids it"
          icon={Layers}
          accent="cyan"
        />
        <StatCard
          label="SLA breach hours"
          value={String(summary.slaBreachCount)}
          hint={summary.slaBreachCount > 0 ? 'Hours served above the 70% target utilisation' : 'No breach hour in this run'}
          icon={AlertTriangle}
          accent={summary.slaBreachCount > 0 ? 'rose' : 'emerald'}
        />
        <StatCard
          label="Scale-out events"
          value={String(summary.scaleOutEventCount)}
          hint="New instances serve only from the next hour"
          icon={ArrowUpRight}
          accent="cyan"
        />
        <StatCard
          label="Scale-in events"
          value={String(summary.scaleInEventCount)}
          hint="Idle instances stop serving in the same hour"
          icon={ArrowDownRight}
          accent="violet"
        />
      </div>

      {/* Findings + run parameters */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">{instanceType.label}</Badge>
          <Badge tone="slate">
            Start {summary.initialInstances} · Min {summary.minInstances} · Max {summary.maxInstances}
          </Badge>
          <Badge tone="slate">Target utilisation {Math.round(summary.targetUtilisation * 100)}% (official)</Badge>
          <Badge tone="slate">Scale-up delay {summary.scaleUpDelayHours} h (official)</Badge>
          <Badge tone="slate">
            Scale-out step {policy.effectiveScaleOutStepPerHour ?? 'no limit'} · Scale-in step{' '}
            {policy.effectiveScaleInStepPerHour ?? 'no limit'} · Cooldown {policy.cooldownHours} h
          </Badge>
        </div>
        <ul className="mt-4 space-y-2">
          {findings.map((line, index) => (
            <li key={index} className="flex gap-3 text-sm leading-relaxed text-slate-300">
              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Charts */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            icon={Activity}
            title="Instances per hour"
            subtitle="Instances needed each hour against the auto-scaled instances running and fixed provisioning for the peak."
          />
          <div className="px-2 pb-4 pt-3 sm:px-4">
            <ResponsiveContainer width="100%" height={270}>
              <LineChart data={timeline} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#16233d" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: '#1E293B' }} interval={2} />
                <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={34} />
                <Tooltip
                  content={
                    <ChartTooltip
                      labelFormatter={(label) => `Hour ${label}`}
                      valueFormatter={(value) => `${formatNumber(value)} instance(s)`}
                    />
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="fixedInstances"
                  name="Fixed for peak"
                  stroke={CHART_COLORS.violet}
                  strokeWidth={1.8}
                  strokeDasharray="5 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="neededInstances"
                  name="Needed"
                  stroke={CHART_COLORS.cyan}
                  strokeWidth={2.2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="runningInstances"
                  name="Running (auto-scaled)"
                  stroke={CHART_COLORS.blue}
                  strokeWidth={2.4}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={Cpu}
            title="CPU utilisation over 24 hours"
            subtitle="Traffic ÷ running capacity. Red dots are SLA breach hours: traffic served above the 70% target."
          />
          <div className="px-2 pb-4 pt-3 sm:px-4">
            <ResponsiveContainer width="100%" height={270}>
              <LineChart data={breachPoints} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#16233d" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: '#1E293B' }} interval={2} />
                <YAxis
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                  width={40}
                  tickFormatter={(value) => `${value}%`}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      labelFormatter={(label) => `Hour ${label}`}
                      valueFormatter={(value, entry) =>
                        entry?.dataKey === 'breachMarker' ? `${formatNumber(value)}% util.` : `${formatNumber(value)}%`
                      }
                    />
                  }
                />
                <ReferenceLine
                  y={70}
                  stroke={CHART_COLORS.amber}
                  strokeDasharray="4 4"
                  label={{ value: '70% target', fill: '#FCD34D', fontSize: 10.5, position: 'insideTopLeft' }}
                />
                <ReferenceLine y={100} stroke={CHART_COLORS.rose} strokeDasharray="2 4" />
                <Line
                  type="monotone"
                  dataKey="cpuUtilisationPct"
                  name="CPU utilisation %"
                  stroke={CHART_COLORS.blue}
                  strokeWidth={2.2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="breachMarker"
                  name="SLA breach hour"
                  stroke="none"
                  legendType="circle"
                  connectNulls={false}
                  dot={{ r: 4.5, fill: CHART_COLORS.rose, stroke: '#0B1428', strokeWidth: 1.5 }}
                  activeDot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader icon={Gauge} title="Workload variation" subtitle="Requests per second for each hour of the simulated day." />
          <div className="px-2 pb-4 pt-3 sm:px-4">
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={timeline} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="rpsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART_COLORS.violet} stopOpacity={0.45} />
                    <stop offset="100%" stopColor={CHART_COLORS.violet} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#16233d" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: '#1E293B' }} interval={2} />
                <YAxis tick={axisTick} tickLine={false} axisLine={false} width={44} />
                <Tooltip
                  content={
                    <ChartTooltip
                      labelFormatter={(label) => `Hour ${label}`}
                      valueFormatter={(value) => `${formatNumber(value)} req/s`}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="requestsPerSecond"
                  name="Requests per second"
                  stroke={CHART_COLORS.violet}
                  strokeWidth={2.2}
                  fill="url(#rpsFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader icon={IndianRupee} title="Estimated cost per hour" subtitle="Auto-scaled hourly cost against what fixed provisioning would cost every hour." />
          <div className="px-2 pb-4 pt-3 sm:px-4">
            <ResponsiveContainer width="100%" height={250}>
              <ComposedChart data={timeline} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#16233d" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: '#1E293B' }} interval={2} />
                <YAxis
                  tickFormatter={formatCompactINR}
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                  width={52}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                  content={
                    <ChartTooltip
                      labelFormatter={(label) => `Hour ${label}`}
                      valueFormatter={(value) => formatINR(value)}
                    />
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="cost" name="Auto-scaled cost" fill={CHART_COLORS.blue} radius={[4, 4, 0, 0]} maxBarSize={16} />
                <Line
                  type="stepAfter"
                  dataKey="fixedCost"
                  name="Fixed plan hourly cost"
                  stroke={CHART_COLORS.amber}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Timeline table */}
      <Card>
        <CardHeader
          icon={Clock}
          title="Hour-by-hour timeline"
          subtitle="Simulated data for each hour: traffic, instances needed, instances running, CPU utilisation and cost."
        />
        <div className="mt-4 max-h-[440px] overflow-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead className="sticky top-0 z-10 border-y border-white/[0.06] bg-[#0C1730]">
              <tr>
                <th className="th-dark text-left">Hour</th>
                <th className="th-dark text-right">Requests/s</th>
                <th className="th-dark text-right">Needed</th>
                <th className="th-dark text-right">Running</th>
                <th className="th-dark text-right">Fixed</th>
                <th className="th-dark text-right">CPU %</th>
                <th className="th-dark text-right">Cost</th>
                <th className="th-dark text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {timeline.map((entry) => (
                <tr
                  key={entry.hour}
                  className={`border-b border-white/[0.04] ${entry.slaBreach ? 'bg-rose-500/[0.05]' : 'hover:bg-white/[0.02]'}`}
                >
                  <td className="td-dark font-medium tabular-nums text-slate-200">{entry.label}</td>
                  <td className="td-dark text-right tabular-nums">{formatNumber(entry.requestsPerSecond)}</td>
                  <td className="td-dark text-right tabular-nums text-cyan-200">{entry.neededInstances}</td>
                  <td className="td-dark text-right font-medium tabular-nums text-white">{entry.runningInstances}</td>
                  <td className="td-dark text-right tabular-nums text-slate-500">{entry.fixedInstances}</td>
                  <td className="td-dark text-right tabular-nums">{formatPct(entry.cpuUtilisationPct)}</td>
                  <td className="td-dark text-right tabular-nums">{formatINR(entry.cost)}</td>
                  <td className="td-dark">
                    <TimelineStatus entry={entry} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Events + breach hours */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            icon={Zap}
            title="Scaling event log"
            subtitle="Every scale-out and scale-in action taken by the simulator, with the hour it takes effect."
            action={<Badge tone="slate">{events.length} event{events.length === 1 ? '' : 's'}</Badge>}
          />
          <div className="px-5 pb-5 pt-4 sm:px-6">
            {events.length === 0 ? (
              <p className="text-sm text-slate-500">
                No scaling events in this run. The starting instance count already matched every hour (or scaling was blocked by the
                maximum cap, step limit or cooldown).
              </p>
            ) : (
              <ol className="space-y-3">
                {events.map((event, index) => (
                  <li key={index} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={event.type === 'scale-out' ? 'cyan' : 'violet'}>
                        {event.type === 'scale-out' ? (
                          <ArrowUpRight className="h-3 w-3" />
                        ) : (
                          <ArrowDownRight className="h-3 w-3" />
                        )}
                        {event.type === 'scale-out' ? 'Scale-out' : 'Scale-in'}
                      </Badge>
                      <span className="text-sm font-medium text-slate-200">
                        {event.hourLabel} · {event.fromInstances} → {event.toInstances} instances
                      </span>
                      <span className="text-xs text-slate-500">
                        {event.type === 'scale-out'
                          ? `serves from ${event.effectiveHourLabel}`
                          : `takes effect at ${event.effectiveHourLabel}`}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{event.reason}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={AlertTriangle}
            title="SLA breach hours"
            subtitle="Hours where running instances would serve traffic above the 70% target utilisation."
            action={
              <Badge tone={slaBreachHours.length ? 'rose' : 'emerald'}>
                {slaBreachHours.length === 0 ? 'No breach' : `${slaBreachHours.length} hour${slaBreachHours.length === 1 ? '' : 's'}`}
              </Badge>
            }
          />
          <div className="space-y-3 px-5 pb-5 pt-4 sm:px-6">
            {slaBreachHours.length === 0 ? (
              <InfoNote tone="success">
                No SLA breach hour. Every hour had enough running instances to keep traffic at or below the 70% target utilisation.
              </InfoNote>
            ) : (
              <ul className="space-y-3">
                {slaBreachHours.map((entry) => (
                  <li key={entry.hour} className="rounded-xl border border-rose-400/20 bg-rose-500/[0.05] p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="rose">
                        {(entry.cause || entry.breachCause) === 'max-instances-cap' ? 'Max instances cap' : 'Scale-up delay'}
                      </Badge>
                      <span className="text-sm font-medium text-slate-100">
                        {entry.hourLabel} · {formatNumber(entry.requestsPerSecond)} req/s
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-rose-100/80">
                      {entry.explanation} CPU utilisation was {formatPct(entry.cpuUtilisationPct)}.
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs leading-relaxed text-slate-500">
              <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-slate-500" />
              Scale-out takes effect from the next hour (1-hour delay); scale-in stops idle instances in the same hour.
            </p>
          </div>
        </Card>
      </div>

      {/* Notes */}
      <Card className="p-5 sm:p-6">
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-slate-200">Simulation notes ({notes.length})</summary>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400">
            {notes.map((line, index) => (
              <li key={index} className="flex gap-2.5">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-600" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </details>
      </Card>
    </div>
  );
}
