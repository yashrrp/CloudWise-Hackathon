import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarDays,
  CheckCircle2,
  IndianRupee,
  Layers,
  Network,
  PieChart as PieIcon,
  Scale,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import Card, { CardHeader } from './ui/Card';
import StatCard from './ui/StatCard';
import Badge from './ui/Badge';
import { InfoNote } from './ui/Feedback';
import { Select } from './ui/Form';
import ChartTooltip from './ChartTooltip';
import { CHART_COLORS, COST_COLORS, OPTION_SHORT } from '../utils/constants';
import { formatCompactINR, formatINR, formatNumber, formatPct } from '../utils/format';

/**
 * Full presentation of a cost estimate from POST /api/estimate:
 * summary cards, cost comparison chart, distribution donut, breakdown table,
 * IaaS VM size table, mixed plan and break-even bonus cards, assumptions.
 * Used by the Cost Calculator and the saved Scenario page.
 */
export default function CostResults({ estimate }) {
  const options = estimate.options;
  const summary = estimate.summary;
  const requirements = estimate.requirements || { applied: [] };
  const cheapestSuitable = summary.cheapestSuitable;
  const cheapestOverall = summary.cheapestOverall;
  const mixed = estimate.bonus?.mixedPlan;
  const breakEven = estimate.bonus?.breakEven;
  const recommendation = estimate.recommendation;

  const [selectedId, setSelectedId] = useState(null);
  // Summary entries only carry id/name/totals, so always pick the full option object from `options`.
  const defaultOption =
    options.find((option) => cheapestSuitable && option.id === cheapestSuitable.id) ||
    options.find((option) => cheapestOverall && option.id === cheapestOverall.id) ||
    options[0];
  const selected = options.find((option) => option.id === selectedId) || defaultOption;

  const barData = useMemo(
    () =>
      options.map((option) => ({
        name: OPTION_SHORT[option.id] || option.name,
        fullName: option.name,
        Compute: option.computeMonthly,
        Storage: option.storageMonthly,
        Transfer: option.transferMonthly,
        total: option.totalMonthly,
        id: option.id,
      })),
    [options]
  );

  const pieData = [
    { name: 'Compute', value: selected.computeMonthly, color: COST_COLORS.Compute },
    { name: 'Storage', value: selected.storageMonthly, color: COST_COLORS.Storage },
    { name: 'Transfer out', value: selected.transferMonthly, color: COST_COLORS.Transfer },
  ];
  const pieTotal = pieData.reduce((acc, item) => acc + item.value, 0);

  const showBreakEvenLine =
    breakEven && breakEven.breakEvenMonth !== null && breakEven.breakEvenMonth <= breakEven.horizonMonths;

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Cheapest suitable option"
          value={cheapestSuitable ? cheapestSuitable.name : 'None'}
          hint={cheapestSuitable ? cheapestSuitable.detail : 'No listed option meets every requirement.'}
          icon={CheckCircle2}
          accent="emerald"
          badge={
            cheapestSuitable ? (
              <Badge tone="emerald">Meets every requirement</Badge>
            ) : (
              <Badge tone="rose">No suitable option</Badge>
            )
          }
        />
        <StatCard
          label="Monthly estimate"
          value={cheapestSuitable ? formatINR(cheapestSuitable.totalMonthly) : '—'}
          hint={cheapestSuitable ? `30-day month · ${formatINR(cheapestSuitable.dailyCost)} per day` : undefined}
          icon={IndianRupee}
          accent="blue"
        />
        <StatCard
          label="Daily estimate"
          value={cheapestSuitable ? formatINR(cheapestSuitable.dailyCost) : '—'}
          hint="Monthly total ÷ 30 days"
          icon={CalendarDays}
          accent="cyan"
        />
        <StatCard
          label="Cheapest overall"
          value={cheapestOverall ? formatINR(cheapestOverall.totalMonthly) : '—'}
          hint={cheapestOverall ? cheapestOverall.name : undefined}
          icon={TrendingDown}
          accent="violet"
          badge={
            cheapestOverall && (!cheapestSuitable || cheapestOverall.id !== cheapestSuitable.id) ? (
              <Badge tone="amber">Not suitable — fails a requirement</Badge>
            ) : null
          }
        />
      </div>

      {requirements.applied.length > 0 ? (
        <InfoNote tone="warn">
          <span className="font-semibold text-amber-100">Requirements applied: </span>
          {requirements.applied.join(' ')} On-premise is always kept as a valid option.
        </InfoNote>
      ) : null}

      {recommendation ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              icon={Sparkles}
              title="Recommended service model"
              subtitle="Derived from this workload's OS-control requirement, traffic profile and user count."
              action={<Badge tone="cyan">{recommendation.serviceModel.recommended}</Badge>}
            />
            <div className="space-y-3 px-5 pb-5 pt-4 sm:px-6">
              <p className="text-base font-semibold text-white">{recommendation.serviceModel.recommendedName}</p>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
                {(recommendation.serviceModel.reasons || []).slice(0, 3).map((reason, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <Link to="/advisor" className="font-medium text-cyan-300 hover:text-cyan-200">
                  Customise in Cloud Advisor →
                </Link>
                <Link to="/how-we-decide" className="text-slate-400 hover:text-slate-200">
                  How we decide
                </Link>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              icon={Network}
              title="Recommended deployment model"
              subtitle="Derived from data residency ('data must stay on campus') and traffic elasticity."
              action={<Badge tone="violet">{recommendation.deploymentModel.recommended} Cloud</Badge>}
            />
            <div className="space-y-3 px-5 pb-5 pt-4 sm:px-6">
              <p className="text-base font-semibold text-white">{recommendation.deploymentModel.recommendedName}</p>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
                {(recommendation.deploymentModel.reasons || []).slice(0, 3).map((reason, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <Link to="/deployment" className="font-medium text-cyan-300 hover:text-cyan-200">
                  Customise in Deployment Advisor →
                </Link>
                <Link to="/how-we-decide" className="text-slate-400 hover:text-slate-200">
                  How we decide
                </Link>
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Charts */}
      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader
            icon={Scale}
            title="Monthly cost comparison"
            subtitle="On-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise for a 30-day month, with compute, storage and transfer shown separately."
          />
          <div className="px-2 pb-5 pt-3 sm:px-4">
            <ResponsiveContainer width="100%" height={310}>
              <BarChart data={barData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#16233d" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94A3B8', fontSize: 10.5 }}
                  tickLine={false}
                  axisLine={{ stroke: '#1E293B' }}
                  interval={0}
                  angle={-14}
                  textAnchor="end"
                  height={50}
                />
                <YAxis
                  tickFormatter={formatCompactINR}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                  content={
                    <ChartTooltip
                      labelFormatter={(label, payload) => payload?.[0]?.payload?.fullName || label}
                      valueFormatter={(value) => formatINR(value)}
                    />
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Compute" stackId="cost" fill={COST_COLORS.Compute} maxBarSize={58} />
                <Bar dataKey="Storage" stackId="cost" fill={COST_COLORS.Storage} maxBarSize={58} />
                <Bar dataKey="Transfer" stackId="cost" fill={COST_COLORS.Transfer} radius={[6, 6, 0, 0]} maxBarSize={58} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader
            icon={PieIcon}
            title="Cost distribution"
            subtitle="Compute, storage and transfer for one option."
            action={
              <Select
                aria-label="Option for cost distribution"
                className="w-40 py-1.5 text-xs"
                value={selected.id}
                onChange={(event) => setSelectedId(event.target.value)}
                options={options.map((option) => ({ value: option.id, label: option.name }))}
              />
            }
          />
          {pieTotal > 0 ? (
            <div className="px-4 pb-5 pt-2 sm:px-5">
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={54} outerRadius={80} paddingAngle={2} stroke="none">
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip valueFormatter={(value) => formatINR(value)} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-1 space-y-2">
                {pieData.map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 text-slate-400">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: entry.color }} />
                      {entry.name}
                    </span>
                    <span className="tabular-nums text-slate-200">
                      {formatINR(entry.value)}{' '}
                      <span className="text-xs text-slate-500">({formatPct((entry.value / pieTotal) * 100)})</span>
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-white/[0.07] pt-2 text-sm font-semibold text-white">
                  <span>Total · {selected.name}</span>
                  <span className="tabular-nums">{formatINR(selected.totalMonthly)}</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="px-6 pb-6 pt-4 text-sm text-slate-500">Every cost component is ₹0 for this option.</p>
          )}
        </Card>
      </div>

      {/* Breakdown table */}
      <Card>
        <CardHeader
          icon={Layers}
          title="Cost breakdown by option"
          subtitle="Compute, storage and transfer for each option. The highlighted row is the cheapest option that meets your requirements."
        />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead className="border-y border-white/[0.06] bg-white/[0.02]">
              <tr>
                <th className="th-dark text-left">Option</th>
                <th className="th-dark text-center">Suitable</th>
                <th className="th-dark text-right">Compute / month</th>
                <th className="th-dark text-right">Storage / month</th>
                <th className="th-dark text-right">Transfer / month</th>
                <th className="th-dark text-right">Total / month</th>
                <th className="th-dark text-right">Daily</th>
              </tr>
            </thead>
            <tbody>
              {options.map((option) => {
                const isCheapest = cheapestSuitable && option.id === cheapestSuitable.id;
                return (
                  <tr
                    key={option.id}
                    className={`border-b border-white/[0.05] transition ${
                      isCheapest ? 'bg-blue-500/[0.07]' : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <td className="td-dark max-w-[340px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-100">{option.name}</span>
                        {isCheapest ? <Badge tone="emerald">Cheapest suitable</Badge> : null}
                        {!option.suitable ? <Badge tone="rose">Not suitable</Badge> : null}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">{option.detail}</p>
                      {!option.suitable ? (
                        <p className="mt-1 text-xs leading-relaxed text-rose-300/80">{option.suitabilityReasons.join(' ')}</p>
                      ) : null}
                    </td>
                    <td className="td-dark text-center">
                      {option.suitable ? <Badge tone="emerald">Yes</Badge> : <Badge tone="rose">No</Badge>}
                    </td>
                    <td className="td-dark text-right tabular-nums">{formatINR(option.computeMonthly)}</td>
                    <td className="td-dark text-right tabular-nums">{formatINR(option.storageMonthly)}</td>
                    <td className="td-dark text-right tabular-nums">{formatINR(option.transferMonthly)}</td>
                    <td className="td-dark text-right font-semibold tabular-nums text-white">
                      {formatINR(option.totalMonthly)}
                    </td>
                    <td className="td-dark text-right tabular-nums">{formatINR(option.dailyCost)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="px-5 py-4 text-xs leading-relaxed text-slate-500 sm:px-6">
          {summary.note} All amounts are simulated from the fictional ABES Cloud rate card and nothing is really charged.
        </p>
      </Card>

      {/* IaaS size comparison */}
      <Card>
        <CardHeader
          icon={Layers}
          title="IaaS VM size comparison"
          subtitle="All three on-demand VM sizes from the rate card. The cheapest size becomes the headline on-demand IaaS option."
        />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead className="border-y border-white/[0.06] bg-white/[0.02]">
              <tr>
                <th className="th-dark text-left">VM size</th>
                <th className="th-dark text-right">Rate</th>
                <th className="th-dark text-right">Capacity</th>
                <th className="th-dark text-right">Peak instances</th>
                <th className="th-dark text-right">Monthly instance-hours</th>
                <th className="th-dark text-right">On-demand compute</th>
                <th className="th-dark text-right">Reserved compute (40% off)</th>
              </tr>
            </thead>
            <tbody>
              {estimate.iaasSizes.map((size) => (
                <tr key={size.id} className="border-b border-white/[0.05]">
                  <td className="td-dark">
                    <span className="font-medium text-slate-100">{size.label}</span>
                    <span className="ml-2 text-xs text-slate-500">{size.specs}</span>
                  </td>
                  <td className="td-dark text-right tabular-nums">{formatINR(size.hourlyRate)}/h</td>
                  <td className="td-dark text-right tabular-nums">{formatNumber(size.capacityRps)} req/s</td>
                  <td className="td-dark text-right tabular-nums">{size.peakInstances}</td>
                  <td className="td-dark text-right tabular-nums">{formatNumber(size.monthlyInstanceHours)}</td>
                  <td className="td-dark text-right tabular-nums">{formatINR(size.onDemandComputeMonthly)}</td>
                  <td className="td-dark text-right tabular-nums">{formatINR(size.reservedComputeMonthly)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Bonus features */}
      {mixed && breakEven ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader
              icon={Scale}
              title="Mixed plan: reserved base + on-demand peaks"
              subtitle="The engine tries every reserved count from 0 to the peak and keeps the cheapest split."
              action={
                mixed.suitable ? (
                  <Badge tone="violet">Cheapest mix found</Badge>
                ) : (
                  <Badge tone="amber">Uses public cloud — not suitable</Badge>
                )
              }
            />
            <div className="space-y-4 px-5 pb-5 pt-4 sm:px-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <p className="text-xs text-slate-500">Reserved base · {mixed.vmSize}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-white">
                    {mixed.reservedInstances} × {formatINR(mixed.reservedHourlyRate)}/h
                  </p>
                  <p className="text-xs text-slate-500">{formatINR(mixed.reservedMonthly)} per month (720 h billed)</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <p className="text-xs text-slate-500">On-demand for peaks</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-white">
                    {mixed.onDemandExtraAtPeak} at peak
                  </p>
                  <p className="text-xs text-slate-500">{formatINR(mixed.onDemandMonthly)} per month</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <p className="text-xs text-slate-500">Mixed plan total</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-white">{formatINR(mixed.totalMonthly)}</p>
                  <p className="text-xs text-slate-500">{formatINR(mixed.dailyCost)} per day · incl. storage + transfer</p>
                </div>
                <div className="rounded-xl border border-emerald-400/15 bg-emerald-500/[0.05] p-3.5">
                  <p className="text-xs text-emerald-200/70">Saving vs pure on-demand IaaS</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-200">
                    {formatINR(mixed.savingVsOnDemandMonthly)}
                  </p>
                  <p className="text-xs text-emerald-200/60">{formatPct(mixed.savingVsOnDemandPct)} of the on-demand bill</p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-500">{mixed.explanation}</p>
              {!mixed.suitable ? (
                <p className="text-xs leading-relaxed text-rose-300/80">{mixed.suitabilityReasons.join(' ')}</p>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader
              icon={TrendingDown}
              title="On-premise break-even"
              subtitle={`Cumulative on-premise cost against ${breakEven.cloudOptionName}, the cheapest suitable cloud option.`}
              action={
                breakEven.breakEvenMonth ? (
                  <Badge tone={breakEven.withinTerm ? 'emerald' : 'amber'}>
                    {breakEven.withinTerm
                      ? `Break-even: month ${breakEven.breakEvenMonth}`
                      : `Break-even: month ${breakEven.breakEvenMonth} · after 36 months`}
                  </Badge>
                ) : (
                  <Badge tone="slate">No break-even</Badge>
                )
              }
            />
            <div className="px-2 pb-2 pt-3 sm:px-4">
              <ResponsiveContainer width="100%" height={230}>
                <LineChart data={breakEven.series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#16233d" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#1E293B' }}
                    tickFormatter={(month) => `M${month}`}
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={formatCompactINR}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        labelFormatter={(month) => `Month ${month}`}
                        valueFormatter={(value) => formatINR(value)}
                      />
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {showBreakEvenLine ? (
                    <ReferenceLine
                      x={breakEven.breakEvenMonth}
                      stroke={CHART_COLORS.amber}
                      strokeDasharray="4 4"
                      label={{ value: `Month ${breakEven.breakEvenMonth}`, fill: '#FCD34D', fontSize: 11, position: 'insideTopRight' }}
                    />
                  ) : null}
                  <Line
                    type="monotone"
                    dataKey="onPremiseCumulative"
                    name="On-premise (cumulative)"
                    stroke={CHART_COLORS.amber}
                    strokeWidth={2.2}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cloudCumulative"
                    name={`${breakEven.cloudOptionName} (cumulative)`}
                    stroke={CHART_COLORS.blue}
                    strokeWidth={2.2}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-3 px-5 pb-5 pt-1 sm:px-6">
              <p className="text-xs leading-relaxed text-slate-400">{breakEven.note}</p>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                  <p className="text-slate-500">On-premise servers</p>
                  <p className="mt-1 font-semibold tabular-nums text-slate-100">{breakEven.onPremiseServers}</p>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                  <p className="text-slate-500">One-time cost</p>
                  <p className="mt-1 font-semibold tabular-nums text-slate-100">{formatINR(breakEven.onPremiseOneTimeTotal)}</p>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                  <p className="text-slate-500">Upkeep / month</p>
                  <p className="mt-1 font-semibold tabular-nums text-slate-100">{formatINR(breakEven.onPremiseUpkeepMonthly)}</p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Assumptions */}
      <Card className="p-5 sm:p-6">
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-slate-200">
            Assumptions used in this estimate ({estimate.assumptions.length})
          </summary>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400">
            {estimate.assumptions.map((line, index) => (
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
