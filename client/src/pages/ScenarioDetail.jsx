import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Calculator,
  Download,
  FileText,
  GitCompareArrows,
  Share2,
  Table2,
  Trash2,
} from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button, { buttonClass } from '../components/ui/Button';
import { ErrorAlert, InfoNote, PageHeader, Skeleton } from '../components/ui/Feedback';
import CostResults from '../components/CostResults';
import SimulationResults from '../components/SimulationResults';
import { useToast } from '../context/ToastContext';
import { deleteReport, exportScenarioUrl, getErrorMessage, getReport } from '../services/api';
import { formatDate, formatNumber } from '../utils/format';

function templateLabel(template) {
  if (template === 'college-erp') return 'College ERP';
  if (template === 'food-delivery') return 'Food delivery';
  return 'Custom curve';
}

export default function ScenarioDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [scenario, setScenario] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = (requestRef.current += 1);
    setLoading(true);
    setError(null);
    try {
      const data = await getReport(id);
      if (requestId !== requestRef.current) return;
      setScenario(data);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setError(getErrorMessage(err));
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setScenario(null);
    setConfirming(false);
    load();
  }, [load]);

  const deleteScenario = async () => {
    setDeleting(true);
    try {
      await deleteReport(id);
      toast.success('Scenario deleted from the database.');
      navigate('/reports');
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleting(false);
      setConfirming(false);
    }
  };

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Share link copied to the clipboard.');
    } catch {
      toast.error('Clipboard is blocked in this browser. Copy the address bar URL manually.');
    }
  };

  if (loading && !scenario) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error || !scenario) {
    return (
      <div className="space-y-6">
        <Link to="/reports" className={buttonClass('secondary', 'sm')}>
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Reports
        </Link>
        <ErrorAlert
          title="This scenario could not be opened"
          message={
            error ||
            'The scenario was not found. It may have been deleted, or the link may be wrong. Check the URL and try again.'
          }
          onRetry={load}
        />
        <div className="flex flex-wrap gap-2">
          <Link to="/reports" className={buttonClass('primary', 'md')}>
            View saved scenarios
          </Link>
          <Link to="/calculator" className={buttonClass('secondary', 'md')}>
            <Calculator className="h-4 w-4" /> Create a new estimate
          </Link>
        </div>
      </div>
    );
  }

  const workload = scenario.workload || {};
  const peak = Array.isArray(workload.traffic) && workload.traffic.length > 0 ? Math.max(...workload.traffic) : 0;
  const shareUrl = `${window.location.origin}/scenario/${scenario.id}`;
  const simulation = scenario.simulation || null;

  return (
    <div className="space-y-6">
      <Link to="/reports" className={buttonClass('secondary', 'sm')}>
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Reports
      </Link>

      <PageHeader
        title={scenario.name}
        description={scenario.notes || 'Saved CloudWise scenario. The server recomputed the estimate from the stored workload when it was saved.'}
        actions={
          <>
            <a href={exportScenarioUrl(scenario.id, 'pdf')} target="_blank" rel="noreferrer" className={buttonClass('primary', 'md')}>
              <FileText className="h-4 w-4" /> Download PDF report
            </a>
            <a href={exportScenarioUrl(scenario.id, 'csv')} className={buttonClass('secondary', 'md')}>
              <Table2 className="h-4 w-4" /> Download CSV
            </a>
            <Link to={`/compare?a=${scenario.id}`} className={buttonClass('secondary', 'md')}>
              <GitCompareArrows className="h-4 w-4" /> Compare
            </Link>
          </>
        }
      />

      {/* Share + details */}
      <Card>
        <CardHeader
          icon={Share2}
          title="Shareable URL"
          subtitle="Send this address to an evaluator. The scenario is loaded from MongoDB through GET /api/reports/:id."
          action={<Badge tone="emerald">Saved</Badge>}
        />
        <div className="px-5 pb-5 pt-4 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 truncate rounded-lg border border-white/[0.08] bg-[#050914] px-3 py-2 text-xs text-cyan-200">
              {shareUrl}
            </code>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" icon={Share2} onClick={copyShareLink}>
                Copy link
              </Button>
              <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setConfirming(true)} className="text-rose-300 hover:bg-rose-500/10 hover:text-rose-200">
                Delete scenario
              </Button>
            </div>
          </div>
          {confirming ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/[0.07] px-4 py-3">
              <p className="flex-1 text-sm text-rose-100">
                Delete “{scenario.name}” permanently? The shareable URL will stop working for everyone.
              </p>
              <Button variant="danger" size="sm" loading={deleting} onClick={deleteScenario}>
                Yes, delete
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={deleting}>
                Cancel
              </Button>
            </div>
          ) : null}

          <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Traffic curve', templateLabel(workload.template)],
              ['Users', formatNumber(workload.users)],
              ['Peak traffic', `${formatNumber(peak)} req/s`],
              ['Storage', `${formatNumber(workload.storageGB)} GB`],
              ['Data transfer out', `${formatNumber(workload.dataOutGB)} GB`],
              ['OS-level control needed', workload.needsOsControl ? 'Yes' : 'No'],
              ['Data must stay on campus', workload.dataOnCampus ? 'Yes' : 'No'],
              ['Saved at', formatDate(scenario.createdAt)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <dt className="text-[11px] uppercase tracking-wider text-slate-500">{label}</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-100">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-slate-500">
            Scenario ID <span className="font-mono text-slate-400">{scenario.id}</span>
            {scenario.updatedAt ? ` · last updated ${formatDate(scenario.updatedAt)}` : ''}
          </p>
        </div>
      </Card>

      <div>
        <h2 className="mb-1 text-lg font-semibold tracking-tight text-white">Monthly cost comparison</h2>
        <p className="mb-4 text-sm text-slate-400">
          Recomputed on the server from the stored workload with the ABES Cloud rate card. All amounts are simulated.
        </p>
        <CostResults estimate={scenario.estimate} />
      </div>

      {simulation ? (
        <div>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold tracking-tight text-white">
            <Activity className="h-5 w-5 text-cyan-300" /> 24-hour auto-scaling simulation
          </h2>
          <p className="mb-4 text-sm text-slate-400">
            Deterministic run stored with this scenario. The same inputs always give these same results.
          </p>
          <SimulationResults simulation={simulation} />
        </div>
      ) : (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight text-white">24-hour auto-scaling simulation</h2>
          <InfoNote>
            This scenario was saved from the Cost Calculator, so it has no 24-hour simulation.{' '}
            <Link to="/simulator" className="font-semibold text-cyan-200 underline-offset-2 hover:underline">
              Run the Scaling Simulator
            </Link>{' '}
            and press Save simulation to store a scenario with an elasticity run.
          </InfoNote>
        </div>
      )}
    </div>
  );
}
