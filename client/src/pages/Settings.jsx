import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, CheckCircle2, ChevronRight, Database, ExternalLink, RefreshCw, RotateCcw, Save, Server, Settings as SettingsIcon } from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button, { buttonClass } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Form';
import { InfoNote, PageHeader } from '../components/ui/Feedback';
import { useToast } from '../context/ToastContext';
import useBackendHealth from '../hooks/useBackendHealth';
import { API_BASE_URL, healthEndpointUrl } from '../services/api';
import { DEFAULT_SETTINGS, clearSettings, loadSettings, normaliseSettings, saveSettings } from '../utils/settings';

const TEMPLATE_OPTIONS = [
  { value: 'college-erp', label: 'College ERP template' },
  { value: 'food-delivery', label: 'Food delivery template' },
];

const INSTANCE_OPTIONS = [
  { value: 'iaas-small', label: 'IaaS VM Small — ₹4/h · 100 req/s' },
  { value: 'iaas-medium', label: 'IaaS VM Medium — ₹8/h · 200 req/s' },
  { value: 'iaas-large', label: 'IaaS VM Large — ₹16/h · 400 req/s' },
  { value: 'paas', label: 'PaaS app instance — ₹6/h · 150 req/s' },
];

function HealthRow({ label, value, badge }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] py-2.5 text-sm last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="flex items-center gap-2 text-right font-medium text-slate-200">
        {value}
        {badge || null}
      </span>
    </div>
  );
}

export default function Settings() {
  const toast = useToast();
  const health = useBackendHealth(30000);
  const [saved, setSaved] = useState(() => loadSettings());
  const [form, setForm] = useState(() => loadSettings());

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const validate = () => {
    const users = Number(form.defaultUsers);
    const storage = Number(form.defaultStorageGB);
    const dataOut = Number(form.defaultDataOutGB);
    const maxInst = Number(form.defaultMaxInstances);
    if (form.defaultUsers === '' || !Number.isInteger(users) || users < 0) return 'Default users must be a whole number of 0 or more.';
    if (form.defaultStorageGB === '' || !Number.isFinite(storage) || storage < 0) return 'Default storage must be a number of 0 GB or more.';
    if (form.defaultDataOutGB === '' || !Number.isFinite(dataOut) || dataOut < 0) return 'Default data transfer must be a number of 0 GB or more.';
    if (form.defaultMaxInstances === '' || !Number.isInteger(maxInst) || maxInst < 1 || maxInst > 1000) {
      return 'Default maximum instances must be a whole number from 1 to 1000.';
    }
    return null;
  };

  const onSave = (event) => {
    event.preventDefault();
    const error = validate();
    if (error) {
      toast.error(error);
      return;
    }
    const next = normaliseSettings({
      ...form,
      defaultUsers: Number(form.defaultUsers),
      defaultStorageGB: Number(form.defaultStorageGB),
      defaultDataOutGB: Number(form.defaultDataOutGB),
      defaultMaxInstances: Number(form.defaultMaxInstances),
    });
    const ok = saveSettings(next);
    if (!ok) {
      toast.error('This browser blocks local storage (for example private mode), so defaults cannot be saved here.');
      return;
    }
    setSaved(next);
    setForm(next);
    toast.success('Workspace defaults saved for this browser.');
  };

  const onReset = () => {
    clearSettings();
    setSaved({ ...DEFAULT_SETTINGS });
    setForm({ ...DEFAULT_SETTINGS });
    toast.info('Defaults restored to the factory values.');
  };

  const healthData = health.data;
  const healthUrl = healthEndpointUrl();
  const displayHealthUrl = /^https?:\/\//.test(healthUrl) ? healthUrl : `${window.location.origin}${healthUrl}`;
  const database = healthData?.database;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Workspace defaults for this browser and a live look at the backend connection. Nothing here changes the official ABES Cloud rate card or the scaling parameters — those are fixed by the problem statement."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        {/* Defaults */}
        <Card>
          <CardHeader
            icon={SettingsIcon}
            title="Workspace defaults"
            subtitle="Pre-filled values for the Cost Calculator and the Scaling Simulator. Stored only in this browser (localStorage key cloudwise.settings.v1); the server is not involved."
            action={<Badge tone="slate">This browser only</Badge>}
          />
          <form onSubmit={onSave} className="space-y-5 px-5 pb-5 pt-4 sm:px-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Default traffic template" hint="Curve loaded first on the Calculator and Simulator.">
                <Select value={form.defaultTemplate} onChange={(event) => setField('defaultTemplate', event.target.value)} options={TEMPLATE_OPTIONS} />
              </Field>
              <Field label="Default instance type (simulator)" hint="Used as the simulator’s VM or PaaS instance.">
                <Select value={form.defaultInstanceType} onChange={(event) => setField('defaultInstanceType', event.target.value)} options={INSTANCE_OPTIONS} />
              </Field>
              <Field label="Default users">
                <Input type="number" min="0" step="1" value={form.defaultUsers} onChange={(event) => setField('defaultUsers', event.target.value)} />
              </Field>
              <Field label="Default storage (GB)">
                <Input type="number" min="0" step="10" value={form.defaultStorageGB} onChange={(event) => setField('defaultStorageGB', event.target.value)} />
              </Field>
              <Field label="Default data transfer out (GB)">
                <Input type="number" min="0" step="10" value={form.defaultDataOutGB} onChange={(event) => setField('defaultDataOutGB', event.target.value)} />
              </Field>
              <Field label="Default maximum instances" hint="Whole number from 1 to 1000 (1 to 12 is typical).">
                <Input type="number" min="1" max="1000" step="1" value={form.defaultMaxInstances} onChange={(event) => setField('defaultMaxInstances', event.target.value)} />
              </Field>
            </div>

            <InfoNote>
              The problem statement fixes the official parameters for everyone: target utilisation 70%, minimum 1 instance, scale-up delay 1 hour,
              30-day month. These defaults only change what the forms show first; every calculation still runs on the backend with the official
              values. Current saved defaults: {saved.defaultTemplate === 'food-delivery' ? 'Food delivery' : 'College ERP'} template,{' '}
              {saved.defaultUsers} users, {saved.defaultStorageGB} GB storage, {saved.defaultDataOutGB} GB transfer,{' '}
              {saved.defaultMaxInstances} max instances.
            </InfoNote>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" icon={Save}>
                Save defaults
              </Button>
              <Button type="button" variant="secondary" icon={RotateCcw} onClick={onReset}>
                Restore factory defaults
              </Button>
            </div>
          </form>
        </Card>

        {/* Connection */}
        <div className="space-y-6">
          <Card>
            <CardHeader
              icon={Server}
              title="Backend connection"
              subtitle="The React app talks only to the Express API. This card checks GET /health every 30 seconds."
              action={
                <Button variant="secondary" size="sm" icon={RefreshCw} loading={health.status === 'checking'} onClick={health.refresh}>
                  Re-check
                </Button>
              }
            />
            <div className="px-5 pb-5 pt-4 sm:px-6">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {health.status === 'online' ? (
                  <Badge tone="emerald">
                    <CheckCircle2 className="h-3 w-3" /> Online
                  </Badge>
                ) : health.status === 'checking' || health.waking ? (
                  <Badge tone="cyan">{health.waking ? 'Waking the free backend…' : 'Checking…'}</Badge>
                ) : (
                  <Badge tone="rose">Offline</Badge>
                )}
                {health.latencyMs !== null && health.status === 'online' ? <Badge tone="slate">{health.latencyMs} ms</Badge> : null}
              </div>

              <HealthRow label="API base URL" value={API_BASE_URL || 'Same origin (Vite dev proxy → http://127.0.0.1:5000)'} />
              <HealthRow
                label="Health endpoint"
                value={
                  <a href={healthUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200">
                    {displayHealthUrl} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                }
              />
              {health.status === 'online' && healthData ? (
                <>
                  <HealthRow label="roll_no" value={<code className="text-cyan-200">{String(healthData.roll_no)}</code>} />
                  <HealthRow label="problem" value={<code className="text-cyan-200">{String(healthData.problem)}</code>} />
                  <HealthRow label="commit" value={<code className="text-cyan-200">{String(healthData.commit)}</code>} />
                  <HealthRow label="service" value={String(healthData.service || '—')} />
                  <HealthRow
                    label="database"
                    value={
                      database === 'mongodb-connected' ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-200">
                          <Database className="h-3.5 w-3.5" /> mongodb-connected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-200">
                          <Database className="h-3.5 w-3.5" /> {database || 'unknown'}
                        </span>
                      )
                    }
                  />
                  {database && database !== 'mongodb-connected' ? (
                    <InfoNote tone="warn" className="mt-3">
                      The API is running with its in-memory fallback, because MONGODB_URI is not set or MongoDB was unreachable. Saved scenarios
                      work while the server is running but are lost when it restarts. Set MONGODB_URI to your MongoDB Atlas connection string to
                      persist them.
                    </InfoNote>
                  ) : null}
                </>
              ) : null}
              {health.status === 'offline' ? (
                <InfoNote tone="warn" className="mt-3">
                  The API did not answer. The free Render service sleeps after 15 minutes idle and can take up to a minute to wake; press Re-check,
                  or start the backend locally with <code className="rounded bg-white/[0.08] px-1">cd server &amp;&amp; npm start</code>.
                </InfoNote>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader
              icon={Activity}
              title="Shortcuts"
              subtitle="Useful pages while preparing the demo."
            />
            <div className="space-y-1.5 px-3 pb-4 pt-2 sm:px-4">
              {[
                { to: '/how-we-decide', label: 'How we decide — every rule the backend runs' },
                { to: '/concepts', label: 'About Cloud Computing — concepts linked to features' },
                { to: '/reports', label: 'Reports and History — saved scenarios' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
                >
                  {item.label}
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-600" />
                </Link>
              ))}
              <a
                href={healthUrl}
                target="_blank"
                rel="noreferrer"
                className={`${buttonClass('secondary', 'sm', 'mt-3 w-full')}`}
              >
                Open raw /health JSON <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
