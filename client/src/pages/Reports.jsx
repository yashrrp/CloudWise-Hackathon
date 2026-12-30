import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Calculator,
  Download,
  FileBarChart2,
  FileText,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button, { buttonClass } from '../components/ui/Button';
import { ErrorAlert, InfoNote, PageHeader, Skeleton } from '../components/ui/Feedback';
import { useToast } from '../context/ToastContext';
import { deleteReport, exportAllScenariosUrl, exportScenarioUrl, getErrorMessage, listReports } from '../services/api';
import { formatDate, formatINR, formatNumber, formatPct } from '../utils/format';

function templateLabel(template) {
  if (template === 'college-erp') return 'College ERP';
  if (template === 'food-delivery') return 'Food delivery';
  return 'Custom curve';
}

function ReportRow({ report, confirming, busy, onAskDelete, onCancelDelete, onConfirmDelete }) {
  const sim = report.simulation;
  const suitable = report.cheapestSuitable;
  return (
    <Card className="p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/scenario/${report.id}`}
              className="text-base font-semibold text-white transition hover:text-cyan-200"
            >
              {report.name}
            </Link>
            <Badge tone="slate">{templateLabel(report.workload.template)}</Badge>
            {sim ? <Badge tone="cyan">With 24 h simulation</Badge> : <Badge tone="slate">Cost only</Badge>}
          </div>
          {report.notes ? <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{report.notes}</p> : null}

          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-500">
            <span>
              Saved <span className="text-slate-300">{formatDate(report.createdAt)}</span>
            </span>
            <span>
              Users <span className="text-slate-300">{formatNumber(report.workload.users)}</span>
            </span>
            <span>
              Peak <span className="text-slate-300">{formatNumber(report.workload.peakRps)} req/s</span>
            </span>
            <span>
              Storage <span className="text-slate-300">{formatNumber(report.workload.storageGB)} GB</span>
            </span>
            <span>
              Transfer <span className="text-slate-300">{formatNumber(report.workload.dataOutGB)} GB</span>
            </span>
            <span className="text-slate-600">ID {report.id}</span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">Cheapest suitable option</p>
              {suitable ? (
                <p className="mt-1 text-sm font-semibold text-white">
                  {suitable.name}{' '}
                  <span className="ml-1 font-normal tabular-nums text-cyan-200">{formatINR(suitable.totalMonthly)}/month</span>
                </p>
              ) : (
                <p className="mt-1 text-sm font-semibold text-rose-200">No suitable option</p>
              )}
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">24-hour simulation</p>
              {sim ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                  <span className="font-semibold text-white">{formatINR(sim.totalSimulatedCost)}</span>
                  <span>saved {formatINR(sim.moneySavedDaily)}</span>
                  <span>waste {formatPct(sim.overProvisioningWastePct)}</span>
                  <Badge tone={sim.slaBreachCount > 0 ? 'rose' : 'emerald'}>
                    {sim.slaBreachCount} breach hour{sim.slaBreachCount === 1 ? '' : 's'}
                  </Badge>
                </p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">No simulation stored with this scenario.</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:w-[270px] xl:shrink-0 xl:justify-end">
          <Link to={`/scenario/${report.id}`} className={buttonClass('primary', 'sm')}>
            Open <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <Link to={`/compare?a=${report.id}`} className={buttonClass('secondary', 'sm')}>
            Compare
          </Link>
          <a
            href={exportScenarioUrl(report.id, 'pdf')}
            target="_blank"
            rel="noreferrer"
            className={buttonClass('secondary', 'sm')}
            title="Download the scenario report as a PDF"
          >
            <FileText className="h-3.5 w-3.5" /> PDF
          </a>
          <a
            href={exportScenarioUrl(report.id, 'csv')}
            className={buttonClass('secondary', 'sm')}
            title="Download the scenario as a CSV file"
          >
            <Table2 className="h-3.5 w-3.5" /> CSV
          </a>
          {confirming ? (
            <span className="flex items-center gap-2">
              <Button variant="danger" size="sm" loading={busy} onClick={() => onConfirmDelete(report.id)}>
                Confirm delete
              </Button>
              <Button variant="ghost" size="sm" onClick={onCancelDelete} disabled={busy}>
                Cancel
              </Button>
            </span>
          ) : (
            <Button variant="ghost" size="sm" icon={Trash2} onClick={() => onAskDelete(report.id)} className="text-rose-300 hover:bg-rose-500/10 hover:text-rose-200">
              Delete
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function Reports() {
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const requestRef = useRef(0);

  // Debounce the search box so typing does not fire a request per key.
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(
    async (options = {}) => {
      const requestId = (requestRef.current += 1);
      setLoading(true);
      setError(null);
      try {
        const data = await listReports({ limit: 100, ...(search ? { search } : {}) });
        if (requestId !== requestRef.current) return;
        setReports(data.reports || []);
        setTotal(data.total ?? 0);
        if (options.manual) toast.success('Saved scenarios refreshed.');
      } catch (err) {
        if (requestId !== requestRef.current) return;
        const message = getErrorMessage(err);
        setError(message);
        if (options.manual) toast.error(message);
      } finally {
        if (requestId === requestRef.current) setLoading(false);
      }
    },
    [search, toast]
  );

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async (id) => {
    setDeletingId(id);
    try {
      await deleteReport(id);
      setReports((prev) => prev.filter((item) => item.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
      setConfirmId(null);
      toast.success('Scenario deleted from the database.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const summary = useMemo(() => {
    const withSim = reports.filter((item) => item.simulation).length;
    return { withSim, costOnly: reports.length - withSim };
  }, [reports]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports and History"
        description="Every saved calculation and simulation, stored in MongoDB through the Express API. Open a scenario for its shareable URL, compare two side by side, export PDF or CSV, or delete scenarios you no longer need."
        actions={
          <>
            <Link to="/calculator" className={buttonClass('primary', 'md')}>
              <Calculator className="h-4 w-4" /> New estimate
            </Link>
            <Link to="/simulator" className={buttonClass('secondary', 'md')}>
              <Activity className="h-4 w-4" /> New simulation
            </Link>
          </>
        }
      />

      <Card>
        <CardHeader
          icon={FileBarChart2}
          title="Saved scenarios"
          subtitle={`${total} scenario${total === 1 ? '' : 's'} in the database${search ? ` matching “${search}”` : ''}. Showing ${reports.length} (newest first, up to 100).`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <a href={exportAllScenariosUrl()} className={buttonClass('secondary', 'sm')} title="Download a CSV summary of every saved scenario">
                <Download className="h-3.5 w-3.5" /> Export all CSV
              </a>
              <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => load({ manual: true })} loading={loading && reports.length > 0}>
                Refresh
              </Button>
            </div>
          }
        />
        <div className="px-5 pb-5 pt-4 sm:px-6">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              maxLength={100}
              placeholder="Search by scenario name or notes"
              aria-label="Search saved scenarios"
              className="input-dark pl-9 pr-9"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          {!error && reports.length > 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              In this list: {summary.withSim} with a 24-hour simulation, {summary.costOnly} cost-only.
            </p>
          ) : null}
        </div>
      </Card>

      {error ? <ErrorAlert title="Could not load saved scenarios" message={error} onRetry={() => load({ manual: true })} /> : null}

      {loading && reports.length === 0 && !error ? (
        <div className="space-y-4">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-56 w-full" />
          ))}
        </div>
      ) : null}

      {!loading && !error && reports.length === 0 && total === 0 && !search ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.02] px-6 py-14 text-center">
          <FileText className="mb-3 h-6 w-6 text-cyan-300" />
          <h3 className="text-base font-semibold text-white">No saved scenarios yet</h3>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">
            Run an estimate in the Cost Calculator or a 24-hour run in the Scaling Simulator, then press Save. The scenario appears here with a
            shareable URL like /scenario/&lt;id&gt;.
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

      {!loading && !error && reports.length === 0 && (search || total > 0) ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.02] px-6 py-12 text-center">
          <Search className="mb-3 h-6 w-6 text-cyan-300" />
          <h3 className="text-base font-semibold text-white">No scenarios match “{search}”</h3>
          <p className="mt-1.5 text-sm text-slate-400">Try a shorter word, or clear the search to see all {total} saved scenarios.</p>
          <Button variant="secondary" className="mt-5" onClick={() => setSearchInput('')}>
            Clear search
          </Button>
        </div>
      ) : null}

      {reports.length > 0 ? (
        <div className={`space-y-4 transition ${loading ? 'opacity-60' : ''}`}>
          {reports.map((report) => (
            <ReportRow
              key={report.id}
              report={report}
              confirming={confirmId === report.id}
              busy={deletingId === report.id}
              onAskDelete={(id) => setConfirmId(id)}
              onCancelDelete={() => setConfirmId(null)}
              onConfirmDelete={confirmDelete}
            />
          ))}
        </div>
      ) : null}

      <InfoNote>
        Deleting a scenario removes it for everyone: the shareable URL stops working immediately. PDF and CSV exports are generated on the server
        from the stored scenario. The free Render backend may sleep after 15 minutes idle; the first request can take up to a minute and the
        interface shows a “Waking API” notice while it retries.
      </InfoNote>
    </div>
  );
}
