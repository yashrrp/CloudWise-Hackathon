import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeftRight,
  ArrowUpRight,
  Calculator,
  Download,
  GitCompareArrows,
  IndianRupee,
} from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button, { buttonClass } from '../components/ui/Button';
import { Field, Select } from '../components/ui/Form';
import { ErrorAlert, InfoNote, PageHeader, Skeleton } from '../components/ui/Feedback';
import { exportScenarioUrl, getErrorMessage, getReport, listReports } from '../services/api';
import { formatDate, formatINR, formatNumber, formatPct } from '../utils/format';

function templateLabel(template) {
  if (template === 'college-erp') return 'College ERP';
  if (template === 'food-delivery') return 'Food delivery';
  return 'Custom curve';
}

function peakOf(workload) {
  return Array.isArray(workload?.traffic) && workload.traffic.length > 0 ? Math.max(...workload.traffic) : 0;
}

function DiffCell({ a, b, children, align = 'left' }) {
  const differs = String(a) !== String(b);
  return (
    <td
      className={`td-dark tabular-nums ${align === 'right' ? 'text-right' : ''} ${
        differs ? 'bg-amber-400/[0.06] text-amber-100' : 'text-slate-200'
      }`}
    >
      {children}
      {differs ? <span className="ml-2 align-middle text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">differs</span> : null}
    </td>
  );
}

export default function Compare() {
  const [params, setParams] = useSearchParams();
  const aId = params.get('a') || '';
  const bId = params.get('b') || '';

  const [list, setList] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [pair, setPair] = useState({ a: null, b: null, loading: false, errorA: null, errorB: null });
  const [reloadKey, setReloadKey] = useState(0);

  const loadList = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const data = await listReports({ limit: 100 });
      setList(data.reports || []);
    } catch (err) {
      setListError(getErrorMessage(err));
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const setSelection = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  // Fill missing selections once the list is available.
  useEffect(() => {
    if (list.length === 0) return;
    const next = new URLSearchParams(params);
    let changed = false;
    if (!next.get('a')) {
      next.set('a', list[0].id);
      changed = true;
    }
    if (!next.get('b')) {
      const first = next.get('a');
      const second = list.find((item) => item.id !== first);
      if (second) {
        next.set('b', second.id);
        changed = true;
      }
    }
    if (changed) setParams(next, { replace: true });
  }, [list, params, setParams]);

  useEffect(() => {
    let cancelled = false;
    async function fetchPair() {
      if (!aId && !bId) {
        setPair({ a: null, b: null, loading: false, errorA: null, errorB: null });
        return;
      }
      setPair((prev) => ({ ...prev, loading: true, errorA: null, errorB: null }));
      const [ra, rb] = await Promise.allSettled([
        aId ? getReport(aId) : Promise.resolve(null),
        bId ? getReport(bId) : Promise.resolve(null),
      ]);
      if (cancelled) return;
      setPair({
        a: ra.status === 'fulfilled' ? ra.value : null,
        b: rb.status === 'fulfilled' ? rb.value : null,
        loading: false,
        errorA: ra.status === 'rejected' ? getErrorMessage(ra.reason) : null,
        errorB: rb.status === 'rejected' ? getErrorMessage(rb.reason) : null,
      });
    }
    fetchPair();
    return () => {
      cancelled = true;
    };
  }, [aId, bId, reloadKey]);

  const { a, b } = pair;

  const optionRows = useMemo(() => {
    if (!a || !b) return [];
    return (a.estimate.options || []).map((optionA) => {
      const optionB = (b.estimate.options || []).find((item) => item.id === optionA.id);
      return {
        id: optionA.id,
        name: optionA.name,
        a: optionA.totalMonthly,
        b: optionB ? optionB.totalMonthly : null,
      };
    });
  }, [a, b]);

  const suitableVerdict = useMemo(() => {
    if (!a || !b) return null;
    const sa = a.estimate.summary.cheapestSuitable;
    const sb = b.estimate.summary.cheapestSuitable;
    if (!sa || !sb) {
      if (!sa && !sb) return 'Neither scenario has a suitable option under the official rate card.';
      return `${!sa ? a.name : b.name} has no suitable option, so the suitable totals cannot be compared.`;
    }
    if (sa.totalMonthly === sb.totalMonthly) {
      return `Both scenarios cost the same on the cheapest suitable option: ${formatINR(sa.totalMonthly)} per month.`;
    }
    const cheaper = sa.totalMonthly < sb.totalMonthly ? { name: a.name, value: sa.totalMonthly } : { name: b.name, value: sb.totalMonthly };
    const costly = sa.totalMonthly < sb.totalMonthly ? sb.totalMonthly : sa.totalMonthly;
    const diff = costly - cheaper.value;
    const pct = costly > 0 ? (diff / costly) * 100 : 0;
    return `“${cheaper.name}” is cheaper on the cheapest suitable option: ${formatINR(cheaper.value)} against ${formatINR(costly)} per month, a saving of ${formatINR(diff)} (${formatPct(pct)}).`;
  }, [a, b]);

  const swap = () => {
    const next = new URLSearchParams(params);
    next.set('a', bId || '');
    next.set('b', aId || '');
    setParams(next, { replace: true });
  };

  const optionsA = list.map((item) => ({ value: item.id, label: `${item.name} · ${formatDate(item.createdAt)}` }));
  const optionsB = optionsA;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compare Scenarios"
        description="Pick any two saved scenarios and see them side by side: workload, every monthly cost option, the cheapest suitable choice and their 24-hour simulations. The selection is kept in the URL so you can share it."
        actions={
          <>
            <Link to="/reports" className={buttonClass('secondary', 'md')}>
              Back to Reports
            </Link>
            <Link to="/calculator" className={buttonClass('primary', 'md')}>
              <Calculator className="h-4 w-4" /> New estimate
            </Link>
          </>
        }
      />

      {listError ? <ErrorAlert title="Could not load saved scenarios" message={listError} onRetry={loadList} /> : null}

      {listLoading && list.length === 0 && !listError ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : null}

      {!listLoading && !listError && list.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.02] px-6 py-14 text-center">
          <GitCompareArrows className="mb-3 h-6 w-6 text-cyan-300" />
          <h3 className="text-base font-semibold text-white">Nothing to compare yet</h3>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">
            Save at least two scenarios from the Cost Calculator or the Scaling Simulator. They will appear here for a side-by-side comparison.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link to="/calculator" className={buttonClass('primary', 'md')}>
              <Calculator className="h-4 w-4" /> Open Cost Calculator
            </Link>
            <Link to="/simulator" className={buttonClass('secondary', 'md')}>
              <Activity className="h-4 w-4" /> Open Scaling Simulator
            </Link>
          </div>
        </div>
      ) : null}

      {list.length > 0 ? (
        <Card>
          <CardHeader icon={GitCompareArrows} title="Choose two scenarios" subtitle="Each side loads the full scenario from GET /api/reports/:id." />
          <div className="grid items-end gap-4 px-5 pb-5 pt-4 sm:px-6 lg:grid-cols-[1fr_auto_1fr]">
            <Field label="Scenario A">
              <Select
                value={aId}
                onChange={(event) => setSelection('a', event.target.value)}
                options={[{ value: '', label: 'Select a scenario…' }, ...optionsA]}
              />
            </Field>
            <Button variant="secondary" icon={ArrowLeftRight} onClick={swap} disabled={!aId && !bId} className="lg:mb-0.5">
              Swap
            </Button>
            <Field label="Scenario B">
              <Select
                value={bId}
                onChange={(event) => setSelection('b', event.target.value)}
                options={[{ value: '', label: 'Select a scenario…' }, ...optionsB]}
              />
            </Field>
          </div>
          {list.length === 1 ? (
            <div className="px-5 pb-5 sm:px-6">
              <InfoNote tone="warn">
                Only one scenario is saved. Save a second one from the{' '}
                <Link to="/calculator" className="font-semibold underline-offset-2 hover:underline">
                  Cost Calculator
                </Link>{' '}
                to compare two scenarios side by side.
              </InfoNote>
            </div>
          ) : null}
        </Card>
      ) : null}

      {aId && bId && aId === bId ? (
        <InfoNote tone="warn">Scenario A and Scenario B are the same. Choose two different scenarios to see a useful comparison.</InfoNote>
      ) : null}

      {pair.errorA || pair.errorB ? (
        <ErrorAlert
          title="One of the scenarios could not be loaded"
          message={[pair.errorA ? `Scenario A: ${pair.errorA}` : null, pair.errorB ? `Scenario B: ${pair.errorB}` : null].filter(Boolean).join(' ')}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : null}

      {pair.loading && (!a || !b) ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : null}

      {a && b ? (
        <>
          {/* Scenario headers */}
          <div className="grid gap-4 lg:grid-cols-2">
            {[{ key: 'A', scenario: a }, { key: 'B', scenario: b }].map(({ key, scenario }) => (
              <Card key={key} className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={key === 'A' ? 'blue' : 'violet'}>Scenario {key}</Badge>
                  <Badge tone="slate">{templateLabel(scenario.workload.template)}</Badge>
                  {scenario.simulation ? <Badge tone="cyan">With simulation</Badge> : <Badge tone="slate">Cost only</Badge>}
                </div>
                <h3 className="mt-2 text-lg font-semibold text-white">{scenario.name}</h3>
                {scenario.notes ? <p className="mt-1 text-sm leading-relaxed text-slate-400">{scenario.notes}</p> : null}
                <p className="mt-2 text-xs text-slate-500">Saved {formatDate(scenario.createdAt)} · ID {scenario.id}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to={`/scenario/${scenario.id}`} className={buttonClass('secondary', 'sm')}>
                    Open scenario <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <a href={exportScenarioUrl(scenario.id, 'pdf')} target="_blank" rel="noreferrer" className={buttonClass('secondary', 'sm')}>
                    <Download className="h-3.5 w-3.5" /> PDF
                  </a>
                </div>
              </Card>
            ))}
          </div>

          {suitableVerdict && aId !== bId ? <InfoNote tone="success">{suitableVerdict}</InfoNote> : null}

          {/* Workload comparison */}
          <Card>
            <CardHeader icon={GitCompareArrows} title="Workload comparison" subtitle="Rows that differ between the two scenarios are highlighted in amber." />
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse">
                <thead className="border-y border-white/[0.06] bg-white/[0.02]">
                  <tr>
                    <th className="th-dark text-left">Input</th>
                    <th className="th-dark text-right">Scenario A</th>
                    <th className="th-dark text-right">Scenario B</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Traffic curve', templateLabel(a.workload.template), templateLabel(b.workload.template)],
                    ['Users', formatNumber(a.workload.users), formatNumber(b.workload.users)],
                    ['Peak traffic (req/s)', formatNumber(peakOf(a.workload)), formatNumber(peakOf(b.workload))],
                    ['Storage (GB)', formatNumber(a.workload.storageGB), formatNumber(b.workload.storageGB)],
                    ['Data transfer out (GB)', formatNumber(a.workload.dataOutGB), formatNumber(b.workload.dataOutGB)],
                    ['OS-level control needed', a.workload.needsOsControl ? 'Yes' : 'No', b.workload.needsOsControl ? 'Yes' : 'No'],
                    ['Data must stay on campus', a.workload.dataOnCampus ? 'Yes' : 'No', b.workload.dataOnCampus ? 'Yes' : 'No'],
                  ].map(([label, va, vb]) => (
                    <tr key={label} className="border-b border-white/[0.05]">
                      <td className="td-dark text-slate-300">{label}</td>
                      <DiffCell a={va} b={vb} align="right">{va}</DiffCell>
                      <DiffCell a={vb} b={va} align="right">{vb}</DiffCell>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Monthly cost comparison */}
          <Card>
            <CardHeader
              icon={IndianRupee}
              title="Monthly cost comparison (30-day month)"
              subtitle="Total per month for every option. The cheaper side of each row is marked when the two totals differ."
            />
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse">
                <thead className="border-y border-white/[0.06] bg-white/[0.02]">
                  <tr>
                    <th className="th-dark text-left">Option</th>
                    <th className="th-dark text-right">Scenario A / month</th>
                    <th className="th-dark text-right">Scenario B / month</th>
                    <th className="th-dark text-right">Difference (A − B)</th>
                  </tr>
                </thead>
                <tbody>
                  {optionRows.map((row) => {
                    const diff = row.b === null ? null : row.a - row.b;
                    const cheaper = diff === null || diff === 0 ? null : diff < 0 ? 'A' : 'B';
                    return (
                      <tr key={row.id} className="border-b border-white/[0.05] hover:bg-white/[0.02]">
                        <td className="td-dark text-slate-200">{row.name}</td>
                        <td className={`td-dark text-right tabular-nums ${cheaper === 'A' ? 'font-semibold text-emerald-200' : 'text-slate-200'}`}>
                          {formatINR(row.a)} {cheaper === 'A' ? <Badge tone="emerald" className="ml-1">Cheaper</Badge> : null}
                        </td>
                        <td className={`td-dark text-right tabular-nums ${cheaper === 'B' ? 'font-semibold text-emerald-200' : 'text-slate-200'}`}>
                          {row.b === null ? '—' : formatINR(row.b)} {cheaper === 'B' ? <Badge tone="emerald" className="ml-1">Cheaper</Badge> : null}
                        </td>
                        <td className="td-dark text-right tabular-nums text-slate-400">
                          {diff === null ? '—' : `${diff > 0 ? '+' : ''}${formatINR(diff)}`}
                        </td>
                      </tr>
                    );
                  })}
                  {/* Headline rows */}
                  {[
                    ['Cheapest suitable option', a.estimate.summary.cheapestSuitable, b.estimate.summary.cheapestSuitable],
                    ['Cheapest overall option', a.estimate.summary.cheapestOverall, b.estimate.summary.cheapestOverall],
                    ['Mixed plan (reserved + on-demand)', a.estimate.bonus?.mixedPlan, b.estimate.bonus?.mixedPlan],
                  ].map(([label, va, vb]) => {
                    const totalA = va ? va.totalMonthly : null;
                    const totalB = vb ? vb.totalMonthly : null;
                    const diff = totalA === null || totalB === null ? null : totalA - totalB;
                    return (
                      <tr key={label} className="border-b border-white/[0.05] bg-white/[0.02]">
                        <td className="td-dark">
                          <span className="font-semibold text-white">{label}</span>
                          {va?.name || vb?.name ? (
                            <span className="mt-0.5 block text-xs text-slate-500">
                              {va?.name || 'None'}
                              {vb?.name || vb?.vmSize ? '  ·  ' : ''}
                              {vb?.name || (vb?.vmSize ? `Mixed plan (${vb.vmSize})` : 'None')}
                            </span>
                          ) : null}
                        </td>
                        <td className="td-dark text-right font-semibold tabular-nums text-white">{totalA === null ? 'None' : formatINR(totalA)}</td>
                        <td className="td-dark text-right font-semibold tabular-nums text-white">{totalB === null ? 'None' : formatINR(totalB)}</td>
                        <td className="td-dark text-right tabular-nums text-slate-400">
                          {diff === null ? '—' : `${diff > 0 ? '+' : ''}${formatINR(diff)}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Simulation comparison */}
          <Card>
            <CardHeader
              icon={Activity}
              title="24-hour simulation comparison"
              subtitle="Only scenarios saved from the Scaling Simulator have these values. Results are simulated data."
            />
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse">
                <thead className="border-y border-white/[0.06] bg-white/[0.02]">
                  <tr>
                    <th className="th-dark text-left">Metric (24 hours)</th>
                    <th className="th-dark text-right">Scenario A</th>
                    <th className="th-dark text-right">Scenario B</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Instance type', (s) => (s?.instanceType?.label ?? null)],
                    ['Total simulated cost', (s) => (s ? formatINR(s.summary.totalSimulatedCost) : null)],
                    ['Fixed-for-peak cost', (s) => (s ? formatINR(s.summary.fixedCostDaily) : null)],
                    ['Money saved by scaling', (s) => (s ? formatINR(s.summary.moneySavedDaily) : null)],
                    ['Over-provisioning waste %', (s) => (s ? formatPct(s.summary.overProvisioningWastePct) : null)],
                    ['SLA breach hours', (s) => (s ? String(s.summary.slaBreachCount) : null)],
                    ['Scale-out events', (s) => (s ? String(s.summary.scaleOutEventCount) : null)],
                    ['Scale-in events', (s) => (s ? String(s.summary.scaleInEventCount) : null)],
                    ['Starting instances', (s) => (s ? String(s.summary.initialInstances) : null)],
                    ['Maximum instances allowed', (s) => (s ? String(s.summary.maxInstances) : null)],
                  ].map(([label, getter]) => {
                    const va = getter(a.simulation);
                    const vb = getter(b.simulation);
                    return (
                      <tr key={label} className="border-b border-white/[0.05]">
                        <td className="td-dark text-slate-300">{label}</td>
                        <td className="td-dark text-right tabular-nums text-slate-200">{va === null ? <span className="text-slate-600">Not simulated</span> : va}</td>
                        <td className="td-dark text-right tabular-nums text-slate-200">{vb === null ? <span className="text-slate-600">Not simulated</span> : vb}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {(!a.simulation || !b.simulation) && (
              <p className="px-5 py-4 text-xs leading-relaxed text-slate-500 sm:px-6">
                A scenario saved from the Cost Calculator stores no 24-hour simulation. Save a run from the Scaling Simulator to fill those cells.
              </p>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
