import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Copy,
  FileText,
  Play,
  RotateCcw,
  Save,
  Table2,
} from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button, { buttonClass } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Form';
import { ErrorAlert, InfoNote, PageHeader, Skeleton } from '../components/ui/Feedback';
import SimulationResults from '../components/SimulationResults';
import TrafficCurveEditor from '../components/TrafficCurveEditor';
import { useToast } from '../context/ToastContext';
import { createReport, exportScenarioUrl, getErrorMessage, getTemplates, simulateScaling } from '../services/api';
import { loadSettings } from '../utils/settings';

const INSTANCE_TYPES = [
  { value: 'iaas-small', label: 'IaaS VM Small — ₹4/h · 100 req/s' },
  { value: 'iaas-medium', label: 'IaaS VM Medium — ₹8/h · 200 req/s' },
  { value: 'iaas-large', label: 'IaaS VM Large — ₹16/h · 400 req/s' },
  { value: 'paas', label: 'PaaS app instance — ₹6/h · 150 req/s (one at a time)' },
];

function defaultsFromSettings(settings) {
  return {
    instanceType: settings.defaultInstanceType,
    initialInstances: '1',
    minInstances: '1',
    maxInstances: String(settings.defaultMaxInstances),
    scaleOutStep: '0',
    scaleInStep: '0',
    cooldownHours: '0',
    users: String(settings.defaultUsers),
  };
}

export default function Simulator() {
  const toast = useToast();
  const [settings] = useState(() => loadSettings());

  const [templates, setTemplates] = useState(null);
  const [templatesError, setTemplatesError] = useState(null);
  const [templateId, setTemplateId] = useState(settings.defaultTemplate);
  const [traffic, setTraffic] = useState(null);

  const [form, setForm] = useState(() => defaultsFromSettings(settings));

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestRef = useRef(0);
  const autoRanRef = useRef(false);

  // Save scenario
  const [saveName, setSaveName] = useState('');
  const [saveNotes, setSaveNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [savedInfo, setSavedInfo] = useState(null);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const loadTemplates = useCallback(async () => {
    setTemplatesError(null);
    try {
      const list = await getTemplates();
      setTemplates(list);
      const preferred = list.find((item) => item.id === settings.defaultTemplate) || list[0];
      setTemplateId(preferred.id);
      setTraffic([...preferred.curve]);
      setForm((prev) => ({ ...prev, users: String(preferred.suggestedWorkload.users) }));
    } catch (err) {
      setTemplatesError(getErrorMessage(err));
    }
  }, [settings.defaultTemplate]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const applyTemplate = (value) => {
    setTemplateId(value);
    if (value === 'custom' || !templates) return;
    const found = templates.find((item) => item.id === value);
    if (found) {
      setTraffic([...found.curve]);
      setForm((prev) => ({ ...prev, users: String(found.suggestedWorkload.users) }));
    }
  };

  const onCurveChange = (next) => {
    setTraffic(next);
    if (templateId !== 'custom') setTemplateId('custom');
  };

  const checkForErrors = (f) => {
    const names = {
      initialInstances: 'Initial instances',
      minInstances: 'Minimum instances',
      maxInstances: 'Maximum instances',
      scaleOutStep: 'Scale-out step',
      scaleInStep: 'Scale-in step',
      cooldownHours: 'Cooldown hours',
      users: 'Users',
    };
    const parsed = {};
    for (const key of Object.keys(names)) {
      const value = Number(f[key]);
      if (f[key] === '' || !Number.isInteger(value)) return `${names[key]} must be a whole number.`;
      parsed[key] = value;
    }
    if (parsed.minInstances < 1) return 'Minimum instances must be at least 1 (official rule: 1 at every hour).';
    if (parsed.maxInstances > 1000) return 'Maximum instances must be at most 1000.';
    if (parsed.maxInstances < parsed.minInstances) return 'Maximum instances must be greater than or equal to minimum instances.';
    if (parsed.initialInstances < parsed.minInstances) return 'Initial instances must be greater than or equal to minimum instances.';
    if (parsed.initialInstances > parsed.maxInstances) return 'Initial instances must be less than or equal to maximum instances.';
    if (parsed.scaleOutStep < 0 || parsed.scaleOutStep > 1000) return 'Scale-out step must be from 0 to 1000 (0 = no extra limit).';
    if (parsed.scaleInStep < 0 || parsed.scaleInStep > 1000) return 'Scale-in step must be from 0 to 1000 (0 = no extra limit).';
    if (parsed.cooldownHours < 0 || parsed.cooldownHours > 12) return 'Cooldown hours must be from 0 to 12.';
    if (parsed.users < 0) return 'Users must be 0 or more.';
    return { parsed };
  };

  const simPayload = useMemo(() => {
    if (!traffic || traffic.length !== 24) return { payload: null, values: null, error: null };
    const check = checkForErrors(form);
    if (typeof check === 'string') return { payload: null, values: null, error: check };
    const { parsed } = check;
    return {
      error: null,
      values: parsed,
      payload: {
        traffic,
        template: templateId,
        instanceType: form.instanceType,
        initialInstances: parsed.initialInstances,
        minInstances: parsed.minInstances,
        maxInstances: parsed.maxInstances,
        policy: {
          scaleOutStep: parsed.scaleOutStep,
          scaleInStep: parsed.scaleInStep,
          cooldownHours: parsed.cooldownHours,
        },
      },
    };
  }, [traffic, templateId, form]);

  const runSimulation = useCallback(
    async (payload, options = {}) => {
      const requestId = (requestRef.current += 1);
      setLoading(true);
      setError(null);
      setSavedInfo(null);
      try {
        const data = await simulateScaling(payload);
        if (requestId === requestRef.current) {
          setResult(data);
          if (options.manual) toast.success('Simulation finished: 24 hours simulated.');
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

  // Run the default simulation once the templates arrive, so the page is not empty.
  useEffect(() => {
    if (!traffic || autoRanRef.current) return;
    const check = checkForErrors(form);
    if (typeof check === 'string') return;
    autoRanRef.current = true;
    runSimulation({
      traffic,
      template: templateId,
      instanceType: form.instanceType,
      initialInstances: check.parsed.initialInstances,
      minInstances: check.parsed.minInstances,
      maxInstances: check.parsed.maxInstances,
      policy: {
        scaleOutStep: check.parsed.scaleOutStep,
        scaleInStep: check.parsed.scaleInStep,
        cooldownHours: check.parsed.cooldownHours,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [traffic]);

  const startSimulation = (event) => {
    event.preventDefault();
    if (!simPayload.payload) {
      toast.error(simPayload.error || 'Fix the simulation inputs first.');
      return;
    }
    runSimulation(simPayload.payload, { manual: true });
  };

  const resetSimulation = () => {
    setForm(defaultsFromSettings(settings));
    const preferred = (templates || []).find((item) => item.id === settings.defaultTemplate) || (templates || [])[0];
    if (preferred) {
      setTemplateId(preferred.id);
      setTraffic([...preferred.curve]);
    } else {
      setTemplateId('custom');
    }
    setResult(null);
    setError(null);
    setSavedInfo(null);
    setSaveName('');
    setSaveNotes('');
    setSaveError(null);
    autoRanRef.current = true; // stay reset until the user presses Run simulation
    toast.info('Simulation reset. Configure the inputs and press Run simulation.');
  };

  const shareUrl = savedInfo ? `${window.location.origin}${savedInfo.sharePath}` : '';

  const saveSimulation = async () => {
    if (!result || !simPayload.payload) {
      toast.error('Run a valid simulation first.');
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
      const values = simPayload.values;
      const created = await createReport({
        name,
        notes: saveNotes.trim(),
        workload: {
          users: values.users,
          traffic,
          template: templateId,
          storageGB: 0,
          dataOutGB: 0,
          needsOsControl: false,
          dataOnCampus: false,
        },
        simulationInput: simPayload.payload,
      });
      setSavedInfo(created);
      toast.success('Scenario and simulation saved. Shareable URL created.');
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

  const templateOptions = [
    ...(templates || []).map((item) => ({ value: item.id, label: `${item.name} template` })),
    { value: 'custom', label: 'Custom curve' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="24-Hour Auto-Scaling Simulator"
        description="Simulate a full day of elasticity on the ABES Cloud rate card: needed instances, running instances, fixed provisioning for the peak, CPU utilisation, cost and every SLA breach hour caused by the 1-hour scale-up delay. Same inputs always give the same result."
        actions={
          <Link to="/how-we-decide" className={buttonClass('secondary', 'md')}>
            How the algorithm works
          </Link>
        }
      />

      <Card>
        <CardHeader
          icon={Activity}
          title="Simulation inputs"
          subtitle="Official parameters are locked: target utilisation 70% per instance, scale-up delay 1 hour, minimum 1 instance at every hour."
        />
        {templatesError ? (
          <div className="px-5 pb-5 pt-4 sm:px-6">
            <ErrorAlert title="Could not load the traffic templates" message={templatesError} onRetry={loadTemplates} />
          </div>
        ) : !templates ? (
          <div className="space-y-3 px-5 pb-5 pt-4 sm:px-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <form onSubmit={startSimulation} noValidate className="space-y-5 px-5 pb-5 pt-4 sm:px-6">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Field label="Traffic template">
                <Select value={templateId} onChange={(event) => applyTemplate(event.target.value)} options={templateOptions} />
              </Field>
              <Field label="Instance type" hint="PaaS instances scale one at a time (rate card rule).">
                <Select
                  value={form.instanceType}
                  onChange={(event) => setField('instanceType', event.target.value)}
                  options={INSTANCE_TYPES}
                />
              </Field>
              <Field label="Users (saved estimate)" hint="Used only for the SaaS cost saved with the scenario.">
                <Input type="number" min="0" step="1" value={form.users} onChange={(event) => setField('users', event.target.value)} />
              </Field>
              <div className="hidden xl:block" />

              <Field label="Initial instances" hint="Instances already running at 00:00.">
                <Input type="number" min="1" step="1" value={form.initialInstances} onChange={(event) => setField('initialInstances', event.target.value)} />
              </Field>
              <Field label="Minimum instances" hint="Never scaled below this; at least 1.">
                <Input type="number" min="1" step="1" value={form.minInstances} onChange={(event) => setField('minInstances', event.target.value)} />
              </Field>
              <Field label="Maximum instances" hint="Scale-out stops at this cap; above it, SLA breaches occur.">
                <Input type="number" min="1" max="1000" step="1" value={form.maxInstances} onChange={(event) => setField('maxInstances', event.target.value)} />
              </Field>
              <Field label="Cooldown (hours)" hint="0 = can scale every hour. Otherwise wait this many full hours after a scaling event.">
                <Input type="number" min="0" max="12" step="1" value={form.cooldownHours} onChange={(event) => setField('cooldownHours', event.target.value)} />
              </Field>
              <Field label="Scale-out step / hour" hint="Maximum new instances per hour. 0 = no extra limit.">
                <Input type="number" min="0" max="1000" step="1" value={form.scaleOutStep} onChange={(event) => setField('scaleOutStep', event.target.value)} />
              </Field>
              <Field label="Scale-in step / hour" hint="Maximum instances removed per hour. 0 = no extra limit.">
                <Input type="number" min="0" max="1000" step="1" value={form.scaleInStep} onChange={(event) => setField('scaleInStep', event.target.value)} />
              </Field>
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="label-dark mb-0">24-hour traffic curve (requests per second)</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Edit any hour to create a custom curve. Peak {traffic ? `${Math.max(...traffic)} req/s` : '—'}.
                  </p>
                </div>
              </div>
              <TrafficCurveEditor traffic={traffic || []} onChange={onCurveChange} />
            </div>

            {simPayload.error ? <InfoNote tone="warn">{simPayload.error}</InfoNote> : null}

            <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-4">
              <Button type="submit" loading={loading} icon={Play}>
                Run simulation
              </Button>
              <Button type="button" variant="secondary" icon={RotateCcw} onClick={resetSimulation} disabled={loading}>
                Reset simulation
              </Button>
              <span className="text-xs text-slate-500">
                Results are simulated data. Scale-out serves from the next hour; scale-in stops idle instances in the same hour.
              </span>
            </div>
          </form>
        )}
      </Card>

      {error ? (
        <ErrorAlert
          title="The simulation could not run"
          message={error}
          onRetry={() => simPayload.payload && runSimulation(simPayload.payload, { manual: true })}
        />
      ) : null}

      {loading && !result ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <Skeleton key={item} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      ) : null}

      {!result && !loading && !error && templates ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.02] px-6 py-12 text-center">
          <Play className="mb-3 h-6 w-6 text-cyan-300" />
          <p className="text-sm font-semibold text-white">No simulation result yet</p>
          <p className="mt-1 max-w-md text-sm text-slate-400">
            Set the initial, minimum and maximum instances, choose a policy, then press Run simulation.
          </p>
        </div>
      ) : null}

      {result ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              {loading
                ? 'Simulating 24 hours on the server…'
                : `Simulated data · ${result.instanceType.label} · ${result.workload.template === 'custom' ? 'custom curve' : `${result.workload.template} template`} · deterministic run`}
            </p>
            <Badge tone="cyan">Simulated · nothing is really charged</Badge>
          </div>

          <div className={loading ? 'opacity-70 transition' : ''}>
            <SimulationResults simulation={result} />
          </div>

          <Card>
            <CardHeader
              icon={Save}
              title="Save this simulation as a scenario"
              subtitle="Stores the workload, the recomputed monthly cost comparison and this 24-hour simulation in the database, with a shareable URL."
            />
            <div className="grid gap-4 px-5 pb-5 pt-4 sm:px-6 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
              <Field label="Scenario name">
                <Input
                  value={saveName}
                  maxLength={80}
                  onChange={(event) => setSaveName(event.target.value)}
                  placeholder="e.g. Food delivery — 24h elastic run"
                />
              </Field>
              <Field label="Notes (optional)">
                <Input
                  value={saveNotes}
                  maxLength={500}
                  onChange={(event) => setSaveNotes(event.target.value)}
                  placeholder="What should the evaluator notice?"
                />
              </Field>
              <Button icon={Save} loading={saving} onClick={saveSimulation} disabled={loading}>
                Save simulation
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
            ) : null}
          </Card>
        </>
      ) : null}

      <Card className="p-5 sm:p-6">
        <h3 className="text-sm font-semibold text-white">How elasticity saves money (explained in one minute)</h3>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate-400">
          A fixed plan must buy for the busiest hour and pay for that capacity all day. An elastic plan adds instances when demand rises and removes
          them when demand falls, so it pays only for instances it needs. The catch is the 1-hour scale-up delay: if traffic jumps faster than one
          hour&apos;s notice, the new instances arrive late and the hour is an SLA breach. The charts above show the trade-off directly: money saved by
          scaling, over-provisioning waste avoided, and the breach hours caused by the delay.
        </p>
      </Card>
    </div>
  );
}
