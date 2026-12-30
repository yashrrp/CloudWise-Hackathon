import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Calculator,
  Copy,
  Download,
  FileText,
  HardDrive,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Table2,
  Users,
} from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button, { buttonClass } from '../components/ui/Button';
import { Field, Input, Select, Toggle } from '../components/ui/Form';
import { ErrorAlert, InfoNote, PageHeader, Skeleton } from '../components/ui/Feedback';
import CostResults from '../components/CostResults';
import TrafficCurveEditor from '../components/TrafficCurveEditor';
import { useToast } from '../context/ToastContext';
import {
  createReport,
  estimateCost,
  exportScenarioUrl,
  getErrorMessage,
  getTemplates,
  parseWorkload,
} from '../services/api';
import { PARSER_EXAMPLES } from '../utils/constants';
import { downloadTextFile, estimateToCsv } from '../utils/exportCsv';
import { loadSettings } from '../utils/settings';
import { formatINR } from '../utils/format';

export default function CostCalculator() {
  const toast = useToast();
  const [settings] = useState(() => loadSettings());

  // Templates (24-hour traffic curves) come from the backend.
  const [templates, setTemplates] = useState(null);
  const [templatesError, setTemplatesError] = useState(null);

  // Workload form
  const [template, setTemplate] = useState(settings.defaultTemplate);
  const [traffic, setTraffic] = useState(null);
  const [users, setUsers] = useState(String(settings.defaultUsers));
  const [storageGB, setStorageGB] = useState(String(settings.defaultStorageGB));
  const [dataOutGB, setDataOutGB] = useState(String(settings.defaultDataOutGB));
  const [needsOsControl, setNeedsOsControl] = useState(false);
  const [dataOnCampus, setDataOnCampus] = useState(false);

  // Plain-English parser
  const [parserText, setParserText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseNotes, setParseNotes] = useState([]);

  // Estimate
  const [estimate, setEstimate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestRef = useRef(0);

  // Save scenario
  const [saveName, setSaveName] = useState('');
  const [saveNotes, setSaveNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [savedInfo, setSavedInfo] = useState(null);

  const loadTemplates = useCallback(async () => {
    setTemplatesError(null);
    try {
      const list = await getTemplates();
      setTemplates(list);
      const preferred = list.find((item) => item.id === settings.defaultTemplate) || list[0];
      setTemplate(preferred.id);
      setTraffic([...preferred.curve]);
    } catch (err) {
      setTemplatesError(getErrorMessage(err));
    }
  }, [settings.defaultTemplate]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const applyTemplate = (value) => {
    setTemplate(value);
    if (value === 'custom' || !templates) return;
    const found = templates.find((item) => item.id === value);
    if (!found) return;
    setTraffic([...found.curve]);
    setUsers(String(found.suggestedWorkload.users));
    setStorageGB(String(found.suggestedWorkload.storageGB));
    setDataOutGB(String(found.suggestedWorkload.dataOutGB));
  };

  const onCurveChange = (next) => {
    setTraffic(next);
    if (template !== 'custom') setTemplate('custom');
  };

  // Client-side check + payload for POST /api/estimate
  const payloadResult = useMemo(() => {
    if (!traffic || traffic.length !== 24) return { payload: null, error: null };
    const usersNum = Number(users);
    const storageNum = Number(storageGB);
    const outNum = Number(dataOutGB);
    if (users === '' || !Number.isInteger(usersNum) || usersNum < 0) {
      return { payload: null, error: 'Users must be a whole number of 0 or more.' };
    }
    if (storageGB === '' || !Number.isFinite(storageNum) || storageNum < 0) {
      return { payload: null, error: 'Storage must be a number of 0 GB or more.' };
    }
    if (dataOutGB === '' || !Number.isFinite(outNum) || outNum < 0) {
      return { payload: null, error: 'Data transfer must be a number of 0 GB or more.' };
    }
    if (traffic.some((value) => typeof value !== 'number' || !Number.isFinite(value) || value < 0)) {
      return { payload: null, error: 'Every traffic value must be 0 or more requests per second.' };
    }
    return {
      payload: {
        users: usersNum,
        traffic,
        template,
        storageGB: storageNum,
        dataOutGB: outNum,
        needsOsControl,
        dataOnCampus,
      },
      error: null,
    };
  }, [traffic, users, storageGB, dataOutGB, template, needsOsControl, dataOnCampus]);

  const runEstimate = useCallback(
    async (payload, options = {}) => {
      const requestId = (requestRef.current += 1);
      setLoading(true);
      setError(null);
      try {
        const data = await estimateCost(payload);
        if (requestId === requestRef.current) {
          setEstimate(data);
          if (options.manual) toast.success('Cost estimate recalculated on the server.');
        }
      } catch (err) {
        if (requestId === requestRef.current) {
          const message = getErrorMessage(err);
          setError(message);
          if (options.manual) toast.error(message);
        }
      } finally {
        if (requestId === requestRef.current) setLoading(false);
      }
    },
    [toast]
  );

  // Recalculate automatically (debounced) whenever a valid input changes.
  useEffect(() => {
    if (!payloadResult.payload) return undefined;
    setSavedInfo(null);
    const timer = window.setTimeout(() => runEstimate(payloadResult.payload), 550);
    return () => window.clearTimeout(timer);
  }, [payloadResult, runEstimate]);

  const manualRecalculate = (event) => {
    event.preventDefault();
    if (!payloadResult.payload) {
      toast.error(payloadResult.error || 'Fix the highlighted input first.');
      return;
    }
    runEstimate(payloadResult.payload, { manual: true });
  };

  const resetInputs = () => {
    const preferred = (templates || []).find((item) => item.id === settings.defaultTemplate) || (templates || [])[0];
    if (preferred) {
      setTemplate(preferred.id);
      setTraffic([...preferred.curve]);
    }
    setUsers(String(settings.defaultUsers));
    setStorageGB(String(settings.defaultStorageGB));
    setDataOutGB(String(settings.defaultDataOutGB));
    setNeedsOsControl(false);
    setDataOnCampus(false);
    setParserText('');
    setParseNotes([]);
    setSaveName('');
    setSaveNotes('');
    setSaveError(null);
    setSavedInfo(null);
    toast.info('Inputs reset to your workspace defaults.');
  };

  const fillFromText = async () => {
    if (!parserText.trim()) {
      toast.info('Type a short description of the workload first.');
      return;
    }
    setParsing(true);
    setParseNotes([]);
    try {
      const parsed = await parseWorkload(parserText);
      const fields = parsed.fields || {};
      let applied = 0;

      if (fields.template && templates) {
        const found = templates.find((item) => item.id === fields.template);
        if (found) {
          setTemplate(found.id);
          setTraffic([...found.curve]);
          applied += 1;
        }
      }
      if (fields.users !== null && fields.users !== undefined) {
        setUsers(String(fields.users));
        applied += 1;
      }
      if (fields.storageGB !== null && fields.storageGB !== undefined) {
        setStorageGB(String(fields.storageGB));
        applied += 1;
      }
      if (fields.dataOutGB !== null && fields.dataOutGB !== undefined) {
        setDataOutGB(String(fields.dataOutGB));
        applied += 1;
      }
      if (fields.needsOsControl !== null && fields.needsOsControl !== undefined) {
        setNeedsOsControl(Boolean(fields.needsOsControl));
        applied += 1;
      }
      if (fields.dataOnCampus !== null && fields.dataOnCampus !== undefined) {
        setDataOnCampus(Boolean(fields.dataOnCampus));
        applied += 1;
      }
      setParseNotes(parsed.notes || []);
      if (applied > 0) {
        toast.success(`Filled ${applied} field(s) from your description. Review the values and adjust if needed.`);
      } else {
        toast.info('No workload details were recognised. See the tips below the box.');
      }
    } catch (err) {
      const message = getErrorMessage(err);
      setParseNotes([message]);
      toast.error(message);
    } finally {
      setParsing(false);
    }
  };

  const shareUrl = savedInfo ? `${window.location.origin}${savedInfo.sharePath}` : '';

  const saveScenario = async () => {
    if (!payloadResult.payload) {
      toast.error(payloadResult.error || 'Fix the inputs before saving.');
      return;
    }
    const name = saveName.trim();
    if (!name) {
      setSaveError('Give the scenario a name first (1 to 80 characters).');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const created = await createReport({ name, notes: saveNotes.trim(), workload: payloadResult.payload });
      setSavedInfo(created);
      toast.success('Scenario saved. Shareable URL created.');
    } catch (err) {
      const message = getErrorMessage(err);
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Share link copied to the clipboard.');
    } catch {
      toast.error('Clipboard is blocked in this browser. Select the link and copy it manually.');
    }
  };

  const exportCsv = () => {
    if (!estimate) return;
    downloadTextFile('cloudwise-estimate.csv', estimateToCsv(estimate));
    toast.success('Estimate downloaded as CSV.');
  };

  const templateOptions = [
    ...(templates || []).map((item) => ({ value: item.id, label: `${item.name} template` })),
    { value: 'custom', label: 'Custom curve' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="ABES Cloud Cost Calculator"
        description="Compare on-demand IaaS, reserved IaaS, PaaS, SaaS and on-premise for a 30-day month with compute, storage and transfer shown separately. Every formula runs on the backend with the official rate card and the 70% target utilisation."
      />

      {/* Plain-English helper */}
      <Card>
        <CardHeader
          icon={Sparkles}
          title="Describe the workload in plain English (optional helper)"
          subtitle="A rule-based parser on our backend fills the form from a short sentence. No AI key or paid service is used. Review the filled values before you rely on them."
        />
        <div className="px-5 pb-5 pt-4 sm:px-6">
          <textarea
            value={parserText}
            onChange={(event) => setParserText(event.target.value)}
            rows={2}
            maxLength={2000}
            placeholder='Example: "College ERP for 800 students, 100 GB storage, 50 GB data out, no OS control needed, public cloud is fine"'
            className="input-dark resize-y"
            aria-label="Plain-English workload description"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={Sparkles} loading={parsing} onClick={fillFromText}>
              Fill form from text
            </Button>
            {PARSER_EXAMPLES.map((example, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setParserText(example)}
                className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-left text-[11px] text-slate-400 transition hover:border-cyan-400/30 hover:text-cyan-200"
              >
                Try example {index + 1}
              </button>
            ))}
          </div>
          {parseNotes.length > 0 ? (
            <ul className="mt-3 space-y-1">
              {parseNotes.map((note, index) => (
                <li key={index} className="text-xs leading-relaxed text-slate-400">
                  • {note}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Card>

      {/* Workload form */}
      <Card>
        <CardHeader
          icon={Calculator}
          title="Workload"
          subtitle="Users, the 24-hour traffic curve, storage, data transfer and two requirement flags. Results recalculate automatically as you type."
        />
        {templatesError ? (
          <div className="px-5 pb-5 pt-4 sm:px-6">
            <ErrorAlert title="Could not load the traffic templates" message={templatesError} onRetry={loadTemplates} />
          </div>
        ) : !templates ? (
          <div className="space-y-3 px-5 pb-5 pt-4 sm:px-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : (
          <form onSubmit={manualRecalculate} noValidate className="space-y-5 px-5 pb-5 pt-4 sm:px-6">
            <div className="grid gap-4 lg:grid-cols-4">
              <Field label="Traffic template" hint="Templates fill the 24 values and suggested users, storage and transfer.">
                <Select value={template} onChange={(event) => applyTemplate(event.target.value)} options={templateOptions} />
              </Field>
              <Field label="Users" hint="Used for the SaaS per-user price and the software model.">
                <Input type="number" min="0" step="1" value={users} onChange={(event) => setUsers(event.target.value)} />
              </Field>
              <Field label="Storage (GB)">
                <Input type="number" min="0" step="10" value={storageGB} onChange={(event) => setStorageGB(event.target.value)} />
              </Field>
              <Field label="Data transfer out (GB)">
                <Input type="number" min="0" step="10" value={dataOutGB} onChange={(event) => setDataOutGB(event.target.value)} />
              </Field>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Toggle
                checked={needsOsControl}
                onChange={setNeedsOsControl}
                label="OS-level control is needed"
                description="Marks PaaS and SaaS as not suitable, because they hide the operating system."
              />
              <Toggle
                checked={dataOnCampus}
                onChange={setDataOnCampus}
                label="Data must stay on campus"
                description="Marks every public cloud option as not suitable. On-premise stays valid."
              />
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="label-dark mb-0">24-hour traffic curve (requests per second, 00:00–23:00)</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Templates: {templates.map((item) => `${item.name} (peak ${Math.max(...item.curve)} req/s)`).join(' · ')}. Editing a value switches to a custom curve.
                  </p>
                </div>
                <span className="text-xs text-slate-500">
                  Peak {traffic ? `${Math.max(...traffic)} req/s` : '—'}
                </span>
              </div>
              <TrafficCurveEditor traffic={traffic || []} onChange={onCurveChange} />
            </div>

            {payloadResult.error ? (
              <InfoNote tone="warn">{payloadResult.error}</InfoNote>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-4">
              <Button type="submit" loading={loading} icon={Calculator}>
                Recalculate now
              </Button>
              <Button type="button" variant="secondary" icon={RotateCcw} onClick={resetInputs} disabled={loading}>
                Reset to defaults
              </Button>
              <span className="text-xs text-slate-500">
                Checks the 24-hour curve with the official formula{' '}
                <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[11px] text-slate-300">ceil(rps ÷ (capacity × 0.70))</code>, minimum 1.
              </span>
            </div>
          </form>
        )}
      </Card>

      {/* Results */}
      {error ? (
        <ErrorAlert
          title="The estimate could not be calculated"
          message={error}
          onRetry={() => payloadResult.payload && runEstimate(payloadResult.payload, { manual: true })}
        />
      ) : null}

      {!estimate && !error && loading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-80 w-full" />
        </div>
      ) : null}

      {estimate ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              {loading ? 'Recalculating on the server…' : 'All values are simulated with the ABES Cloud rate card. Nothing is really charged.'}
              {estimate.summary.cheapestSuitable
                ? ` Cheapest suitable: ${estimate.summary.cheapestSuitable.name} at ${formatINR(estimate.summary.cheapestSuitable.totalMonthly)} per month.`
                : ''}
            </p>
            <Button variant="secondary" size="sm" icon={Download} onClick={exportCsv}>
              Export estimate CSV
            </Button>
          </div>

          <div className={loading ? 'opacity-70 transition' : ''}>
            <CostResults estimate={estimate} />
          </div>

          {/* Save / share / export */}
          <Card>
            <CardHeader
              icon={Save}
              title="Save this scenario"
              subtitle="The server recomputes the estimate from the workload, stores it in the database and returns a shareable URL like /scenario/{id}."
            />
            <div className="grid gap-4 px-5 pb-5 pt-4 sm:px-6 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
              <Field label="Scenario name">
                <Input
                  value={saveName}
                  maxLength={80}
                  onChange={(event) => setSaveName(event.target.value)}
                  placeholder="e.g. College ERP — baseline"
                />
              </Field>
              <Field label="Notes (optional)">
                <Input
                  value={saveNotes}
                  maxLength={500}
                  onChange={(event) => setSaveNotes(event.target.value)}
                  placeholder="Assumptions or audience for this scenario"
                />
              </Field>
              <Button icon={Save} loading={saving} onClick={saveScenario} disabled={loading || !estimate}>
                Save scenario
              </Button>
            </div>
            {saveError ? <p className="px-5 pb-4 text-sm text-rose-300 sm:px-6">{saveError}</p> : null}
            {savedInfo ? (
              <div className="mx-5 mb-5 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] p-4 sm:mx-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="emerald">Saved</Badge>
                  <span className="text-sm text-emerald-100">Shareable URL</span>
                </div>
                <div className="mt-3 flex flex-col gap-2">
                  <code className="truncate rounded-lg border border-white/[0.08] bg-[#050914] px-3 py-2 text-xs text-cyan-200">{shareUrl}</code>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" icon={Copy} onClick={copyShareLink}>
                      Copy link
                    </Button>
                    <Link to={savedInfo.sharePath} className={buttonClass('primary', 'sm')}>
                      Open scenario <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <a href={exportScenarioUrl(savedInfo.id, 'pdf')} target="_blank" rel="noreferrer" className={buttonClass('secondary', 'sm')}>
                      <FileText className="h-3.5 w-3.5" /> Download PDF report
                    </a>
                    <a href={exportScenarioUrl(savedInfo.id, 'csv')} className={buttonClass('secondary', 'sm')}>
                      <Table2 className="h-3.5 w-3.5" /> Download CSV
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <p className="px-5 pb-5 text-xs leading-relaxed text-slate-500 sm:px-6">
                A PDF report of a scenario is available after saving it. Saved scenarios can be compared side by side on the Compare Scenarios page.
              </p>
            )}
          </Card>
        </>
      ) : null}

      {!estimate && !loading && !error && templates ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.02] px-6 py-12 text-center">
          <Play className="mb-3 h-6 w-6 text-cyan-300" />
          <p className="text-sm font-semibold text-white">No estimate yet</p>
          <p className="mt-1 max-w-md text-sm text-slate-400">Fix the input message above, or press Recalculate now.</p>
        </div>
      ) : null}

      <div className="grid gap-3 text-xs text-slate-500 sm:grid-cols-3">
        <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>SaaS is priced at ₹150 per user per month with unlimited capacity, so users drive that option's cost.</span>
        </div>
        <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
          <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>Storage (₹2/GB-month) and transfer (₹5/GB) are charged on every ABES Cloud option and not on on-premise.</span>
        </div>
        <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>The calculation engine lives on the server in server/services/costEngine.js and is covered by automated tests.</span>
        </div>
      </div>
    </div>
  );
}
