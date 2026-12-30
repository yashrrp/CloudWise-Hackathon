import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Calculator, ListChecks, Scale, Sparkles } from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import { ErrorAlert, InfoNote, PageHeader, Skeleton } from '../components/ui/Feedback';
import { getAdvisorRules, getErrorMessage } from '../services/api';
import { DEPLOYMENT_FORM, SERVICE_FORM } from '../utils/constants';
import { formatNumber } from '../utils/format';

function formatEffects(effects) {
  return Object.entries(effects || {})
    .map(([model, points]) => `${model} ${points > 0 ? '+' : ''}${points}`)
    .join(' · ');
}

function RulesTable({ rules }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse">
        <thead className="border-y border-white/[0.06] bg-white/[0.02]">
          <tr>
            <th className="th-dark text-left">#</th>
            <th className="th-dark text-left">If this input</th>
            <th className="th-dark text-left">Has this value</th>
            <th className="th-dark text-left">Then add points</th>
          </tr>
        </thead>
        <tbody>
          {rules.map((rule, index) => (
            <tr key={rule.id || index} className="border-b border-white/[0.05] align-top">
              <td className="td-dark tabular-nums text-slate-500">{index + 1}</td>
              <td className="td-dark whitespace-nowrap font-medium text-slate-200">{rule.input}</td>
              <td className="td-dark text-slate-300">{rule.when}</td>
              <td className="td-dark">
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(rule.effects || {}).map(([model, points]) => (
                    <Badge key={model} tone={points > 0 ? 'cyan' : 'slate'}>
                      {model} {points > 0 ? '+' : ''}
                      {points}
                    </Badge>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function inputLabels(inputs, form) {
  const map = {};
  (inputs || []).forEach((item) => {
    if (item && item.key) map[item.key] = form?.[item.key]?.label || item.label || item.key;
  });
  return map;
}

export default function HowWeDecide() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getAdvisorRules());
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const serviceLabels = inputLabels(data?.serviceModel?.inputs, SERVICE_FORM);
  const deploymentLabels = inputLabels(data?.deploymentModel?.inputs, DEPLOYMENT_FORM);

  return (
    <div className="space-y-6">
      <PageHeader
        title="How we decide"
        description="Every recommendation, rate and simulation rule is listed here exactly as the backend runs it. The page is filled from GET /api/advisor/rules, so it can never drift away from the code."
      />

      {error ? <ErrorAlert title="Could not load the decision rules" message={error} onRetry={load} /> : null}

      {loading && !data ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : null}

      {data ? (
        <>
          <InfoNote>
            <span className="font-semibold">Source of truth: </span>
            the official Problem 2 sheet (page 1) sets the same parameters for every student: target utilisation{' '}
            {Math.round(data.costEngine.systemParameters.targetUtilisation * 100)}%, minimum{' '}
            {data.costEngine.systemParameters.minInstances} instance, scale-up delay {data.costEngine.systemParameters.scaleUpDelayHours} hour,
            30-day month and a 36-month on-premise term. There are no roll-number variants in the official PDF. Rate card version:{' '}
            {data.rateCardVersion}.
          </InfoNote>

          {/* Service model advisor */}
          <Card>
            <CardHeader
              icon={Sparkles}
              title="Service-model advisor: IaaS vs PaaS vs SaaS"
              subtitle={data.serviceModel.summary}
              action={<Badge tone="blue">{data.serviceModel.rules.length} rules</Badge>}
            />
            <div className="px-5 pt-3 text-xs text-slate-500 sm:px-6">
              Tie-break order (highest score wins; a tie goes to the first model in this list):{' '}
              <span className="font-medium text-slate-300">{data.serviceModel.tieBreakOrder.join(' → ')}</span>
            </div>
            <RulesTable rules={data.serviceModel.rules} />
            <p className="px-5 py-4 text-xs leading-relaxed text-slate-500 sm:px-6">
              Inputs read by the engine:{' '}
              {Object.values(serviceLabels).join(', ')}. The full rule objects come from{' '}
              <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[11px] text-slate-300">server/services/serviceModelAdvisor.js</code>.{' '}
              <Link to="/advisor" className="text-cyan-300 hover:text-cyan-200">
                Try the advisor →
              </Link>
            </p>
          </Card>

          {/* Deployment model advisor */}
          <Card>
            <CardHeader
              icon={ListChecks}
              title="Deployment-model advisor: Public vs Private vs Hybrid vs Community"
              subtitle={data.deploymentModel.summary}
              action={<Badge tone="violet">{data.deploymentModel.rules.length} rules</Badge>}
            />
            <div className="px-5 pt-3 text-xs text-slate-500 sm:px-6">
              Tie-break order:{' '}
              <span className="font-medium text-slate-300">{data.deploymentModel.tieBreakOrder.join(' → ')}</span>
            </div>
            <RulesTable rules={data.deploymentModel.rules} />
            <p className="px-5 py-4 text-xs leading-relaxed text-slate-500 sm:px-6">
              Inputs read by the engine: {Object.values(deploymentLabels).join(', ')}. The rules live in{' '}
              <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[11px] text-slate-300">server/services/deploymentModelAdvisor.js</code>.{' '}
              <Link to="/deployment" className="text-cyan-300 hover:text-cyan-200">
                Try the advisor →
              </Link>
            </p>
          </Card>

          {/* Cost engine */}
          <Card>
            <CardHeader
              icon={Calculator}
              title="ABES Cloud cost engine"
              subtitle="How monthly costs are calculated for on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise."
              action={<Badge tone="cyan">{data.costEngine.ratingRules.length} rating rules</Badge>}
            />
            <div className="px-5 pt-4 sm:px-6">
              <div className="rounded-xl border border-white/[0.07] bg-[#050914] px-4 py-3 text-sm text-cyan-100">
                <span className="mr-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Formula</span>
                <code className="text-xs sm:text-sm">{data.costEngine.formula}</code>
              </div>
              <dl className="mt-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
                {[
                  ['Target utilisation', `${Math.round(data.costEngine.systemParameters.targetUtilisation * 100)}%`],
                  ['Minimum instances', data.costEngine.systemParameters.minInstances],
                  ['Scale-up delay', `${data.costEngine.systemParameters.scaleUpDelayHours} h`],
                  ['Days per month', data.costEngine.systemParameters.daysPerMonth],
                  ['Hours per month', data.costEngine.systemParameters.hoursPerMonth],
                  ['On-premise term', `${data.costEngine.systemParameters.onPremiseTermMonths} months`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                    <dt className="text-[11px] text-slate-500">{label}</dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums text-white">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <ol className="mt-5 space-y-3 px-5 pb-5 sm:px-6">
              {data.costEngine.ratingRules.map((rule, index) => (
                <li key={index} className="flex gap-3 text-sm leading-relaxed text-slate-300">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-blue-500/10 text-[11px] font-semibold text-blue-200">
                    {index + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
            <p className="px-5 pb-5 text-xs text-slate-500 sm:px-6">
              Engine:{' '}
              <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[11px] text-slate-300">server/services/costEngine.js</code>.{' '}
              <Link to="/calculator" className="text-cyan-300 hover:text-cyan-200">
                Open the Cost Calculator →
              </Link>
            </p>
          </Card>

          {/* Scaling engine */}
          <Card>
            <CardHeader
              icon={Activity}
              title="24-hour auto-scaling engine"
              subtitle="How the simulator decides when to add instances, when to remove them, and when an hour counts as an SLA breach."
              action={<Badge tone="emerald">{data.scalingEngine.rules.length} rules</Badge>}
            />
            <div className="px-5 pt-4 sm:px-6">
              <div className="rounded-xl border border-white/[0.07] bg-[#050914] px-4 py-3 text-sm text-cyan-100">
                <span className="mr-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Formula</span>
                <code className="text-xs sm:text-sm">{data.scalingEngine.formula}</code>
              </div>
            </div>
            <ol className="mt-5 space-y-3 px-5 pb-5 sm:px-6">
              {data.scalingEngine.rules.map((rule, index) => (
                <li key={index} className="flex gap-3 text-sm leading-relaxed text-slate-300">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-cyan-500/10 text-[11px] font-semibold text-cyan-200">
                    {index + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
            <div className="border-t border-white/[0.06] px-5 py-5 sm:px-6">
              <h3 className="mb-3 text-sm font-semibold text-white">Definitions</h3>
              <dl className="grid gap-3 md:grid-cols-2">
                {Object.entries(data.scalingEngine.definitions).map(([key, value]) => (
                  <div key={key} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                    <dt className="text-xs font-semibold text-cyan-200">{key}</dt>
                    <dd className="mt-1 text-xs leading-relaxed text-slate-400">{value}</dd>
                  </div>
                ))}
              </dl>
              {data.scalingEngine.scaleOutStep || data.scalingEngine.scaleInStep || data.scalingEngine.cooldownHours ? (
                <ul className="mt-4 space-y-2 text-xs leading-relaxed text-slate-500">
                  {[data.scalingEngine.scaleOutStep, data.scalingEngine.scaleInStep, data.scalingEngine.cooldownHours]
                    .filter(Boolean)
                    .map((line, index) => (
                      <li key={index}>• {line}</li>
                    ))}
                </ul>
              ) : null}
              <p className="mt-4 text-xs text-slate-500">
                Engine:{' '}
                <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[11px] text-slate-300">server/services/scalingEngine.js</code>.{' '}
                <Link to="/simulator" className="text-cyan-300 hover:text-cyan-200">
                  Open the Scaling Simulator →
                </Link>
              </p>
            </div>
          </Card>

          {/* Assumptions */}
          <Card>
            <CardHeader
              icon={Scale}
              title="Assumptions and honest limits"
              subtitle={`Every assumption the cost engine used for a calculation is returned with the estimate. Count: ${data.costEngine.assumptions.length}.`}
            />
            <ul className="space-y-2.5 px-5 pb-5 pt-4 sm:px-6">
              {data.costEngine.assumptions.map((line, index) => (
                <li key={index} className="flex gap-2.5 text-sm leading-relaxed text-slate-300">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-600" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p className="px-5 pb-5 text-xs leading-relaxed text-slate-500 sm:px-6">
              Generated from {data.generatedFrom}. Rounding: money is rounded to 2 decimals; on-premise monthly cost is{' '}
              {formatNumber(240000 / 36 + 3000)} per server.
            </p>
          </Card>

          <div className="text-xs text-slate-500">
            Rule effects shown as “{formatEffects({ PaaS: 3, IaaS: 1 })}” mean PaaS gets 3 points and IaaS gets 1 point when that rule matches.
          </div>
        </>
      ) : null}
    </div>
  );
}
