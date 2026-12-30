import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, ListChecks, Play, Sparkles, X } from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button, { buttonClass } from '../components/ui/Button';
import { Field, Select, Toggle } from '../components/ui/Form';
import { EmptyState, ErrorAlert, PageHeader, ScoreBar, Skeleton } from '../components/ui/Feedback';
import { getErrorMessage, recommendServiceModel } from '../services/api';
import { SERVICE_EXAMPLE, SERVICE_FORM } from '../utils/constants';

function BulletList({ items, tone = 'slate' }) {
  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2.5 text-sm leading-relaxed text-slate-300">
          <span
            className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
              tone === 'emerald' ? 'bg-emerald-400' : tone === 'rose' ? 'bg-rose-400' : 'bg-slate-500'
            }`}
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function formatEffects(effects) {
  return Object.entries(effects || {})
    .map(([model, points]) => `${model} ${points > 0 ? '+' : ''}${points}`)
    .join(' · ');
}

export default function ServiceAdvisor() {
  const [form, setForm] = useState({ ...SERVICE_EXAMPLE });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const run = async (payload) => {
    setLoading(true);
    setError(null);
    try {
      const data = await recommendServiceModel(payload);
      setResult(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    run(form);
  };

  const useExample = () => {
    setForm({ ...SERVICE_EXAMPLE });
    run({ ...SERVICE_EXAMPLE });
  };

  const maxScore = result ? Math.max(1, ...Object.values(result.scores)) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cloud Service Model Advisor"
        description="Tell CloudWise how the application should run. A transparent rule engine scores IaaS, PaaS and SaaS and explains every reason. The full list of rules is on the How we decide page."
        actions={
          <Link to="/how-we-decide" className={buttonClass('secondary', 'md')}>
            <ListChecks className="h-4 w-4" /> How we decide
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)]">
        {/* Form */}
        <Card className="h-fit">
          <CardHeader
            icon={Sparkles}
            title="Your requirements"
            subtitle="Eight questions about the application and the team. Nothing is saved until you save a scenario."
          />
          <form onSubmit={onSubmit} className="space-y-4 px-5 pb-5 pt-4 sm:px-6">
            <Field label={SERVICE_FORM.appType.label}>
              <Select
                value={form.appType}
                onChange={(event) => setField('appType', event.target.value)}
                options={SERVICE_FORM.appType.options}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              {['control', 'expertise', 'budget', 'maintenance', 'scalability', 'customization', 'infraPreference'].map((key) => (
                <Field key={key} label={SERVICE_FORM[key].label} className={key === 'infraPreference' ? 'sm:col-span-2' : ''}>
                  <Select
                    value={form[key]}
                    onChange={(event) => setField(key, event.target.value)}
                    options={SERVICE_FORM[key].options}
                  />
                </Field>
              ))}
            </div>

            <Toggle
              checked={form.needsOsControl}
              onChange={(value) => setField('needsOsControl', value)}
              label="OS-level control is needed"
              description="For example root or SSH access to install custom software."
            />

            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="submit" loading={loading} icon={Sparkles} className="flex-1">
                Get recommendation
              </Button>
              <Button type="button" variant="secondary" icon={Play} onClick={useExample} disabled={loading}>
                Example
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              The recommendation is computed by <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[11px] text-slate-300">POST /api/advisor/service-model</code>{' '}
              on the Express backend, not in the browser.
            </p>
          </form>
        </Card>

        {/* Result */}
        <div className="min-w-0 space-y-4">
          {error ? (
            <ErrorAlert title="The recommendation could not be generated" message={error} onRetry={() => run(form)} />
          ) : null}

          {loading && !result ? (
            <div className="space-y-4">
              <Skeleton className="h-72 w-full" />
              <Skeleton className="h-44 w-full" />
            </div>
          ) : null}

          {!result && !loading ? (
            <EmptyState
              icon={Sparkles}
              title="Get a service-model recommendation"
              description="Fill the form and click Get recommendation, or try the example inputs. The advisor will score IaaS, PaaS and SaaS and explain the winner with the exact rules it used."
              action={
                <Button icon={Play} onClick={useExample}>
                  Run with example inputs
                </Button>
              }
              className="py-16"
            />
          ) : null}

          {result ? (
            <div className={`space-y-4 ${loading ? 'opacity-60 transition' : ''}`}>
              {/* Hero */}
              <Card className="overflow-hidden">
                <div className="border-b border-white/[0.06] bg-gradient-to-br from-blue-500/[0.10] via-transparent to-violet-500/[0.08] px-5 py-5 sm:px-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="cyan">Recommended service model</Badge>
                    <Badge tone="slate">Rule engine · {result.appliedRules.length} rule(s) matched</Badge>
                    <Badge tone="slate">Margin over runner-up: {result.margin} pts</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-white">{result.details.name}</h2>
                    <span className="text-sm font-medium text-cyan-300">({result.details.abbreviation})</span>
                  </div>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">{result.details.tagline}</p>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">{result.details.description}</p>
                </div>

                <div className="grid gap-6 px-5 py-5 sm:px-6 lg:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Why this model</h3>
                    <ul className="mt-3 space-y-2.5">
                      {result.reasons.map((reason, index) => (
                        <li key={index} className="flex gap-2.5 text-sm leading-relaxed text-slate-200">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                    {result.supportingFacts?.length ? (
                      <div className="mt-4 space-y-1.5">
                        {result.supportingFacts.map((fact, index) => (
                          <p key={index} className="text-xs leading-relaxed text-slate-500">
                            • {fact}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Scores</h3>
                    <div className="mt-3 space-y-3.5">
                      {result.comparison.map((model, index) => (
                        <ScoreBar
                          key={model.id}
                          label={model.name}
                          value={model.score}
                          max={maxScore}
                          recommended={model.recommended}
                          tone={index === 0 ? 'blue' : index === 1 ? 'cyan' : 'violet'}
                        />
                      ))}
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-500">
                      Tie-break order: {result.tieBreakOrder.join(' → ')}. Runner-up: {result.runnerUp} ({result.scores[result.runnerUp]} pts).
                    </p>
                  </div>
                </div>

                <details className="border-t border-white/[0.06] px-5 py-4 sm:px-6">
                  <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Rules matched in this run ({result.appliedRules.length})
                  </summary>
                  <ul className="mt-3 space-y-2">
                    {result.appliedRules.map((rule) => (
                      <li key={rule.id} className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                        <span className="text-slate-300">{rule.when}</span>
                        <span className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-cyan-200">{formatEffects(rule.effects)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              </Card>

              {/* Details */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card className="p-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-300"><Check className="h-3.5 w-3.5" /></span>
                    Advantages
                  </h3>
                  <div className="mt-3"><BulletList items={result.details.advantages} tone="emerald" /></div>
                </Card>
                <Card className="p-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/10 text-rose-300"><X className="h-3.5 w-3.5" /></span>
                    Disadvantages
                  </h3>
                  <div className="mt-3"><BulletList items={result.details.disadvantages} tone="rose" /></div>
                </Card>
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-white">What you manage</h3>
                  <div className="mt-3"><BulletList items={result.details.customerManages} /></div>
                </Card>
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-white">What the cloud provider manages</h3>
                  <div className="mt-3"><BulletList items={result.details.providerManages} /></div>
                </Card>
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-white">Scalability</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{result.details.scalability}</p>
                  <h3 className="mt-4 text-sm font-semibold text-white">Control and flexibility</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{result.details.controlLevel}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{result.details.flexibility}</p>
                </Card>
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-white">Cost considerations</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{result.details.costConsiderations}</p>
                  <p className="mt-3 rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-xs text-slate-400">
                    <span className="font-semibold text-slate-200">ABES Cloud rate:</span> {result.details.abesCloudRate}
                  </p>
                  <h3 className="mt-4 text-sm font-semibold text-white">Real-world examples</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {result.details.examples.map((example) => (
                      <Badge key={example} tone="slate">{example}</Badge>
                    ))}
                  </div>
                </Card>
              </div>

              {/* Comparison table */}
              <Card>
                <CardHeader
                  icon={ListChecks}
                  title="IaaS vs PaaS vs SaaS"
                  subtitle="Who manages what, and how the three models compare. The recommended column is highlighted."
                />
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[880px] border-collapse">
                    <thead className="border-y border-white/[0.06] bg-white/[0.02]">
                      <tr>
                        <th className="th-dark w-40 text-left">Aspect</th>
                        {result.comparison.map((model) => (
                          <th key={model.id} className={`px-3 py-3 text-left align-top ${model.recommended ? 'bg-blue-500/[0.08]' : ''}`}>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold normal-case text-white">{model.name}</span>
                              {model.recommended ? <Badge tone="emerald">Recommended</Badge> : null}
                            </div>
                            <span className="mt-1 block text-xs font-normal normal-case text-slate-500">{model.score} pts</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ['What the customer manages', (model) => <BulletList items={model.customerManages} />],
                        ['What the cloud provider manages', (model) => <BulletList items={model.providerManages} />],
                        ['Level of control', (model) => model.controlLevel],
                        ['Flexibility', (model) => model.flexibility],
                        ['Maintenance responsibility', (model) => model.maintenance],
                        ['Scalability', (model) => model.scalability],
                        ['Cost considerations', (model) => model.costConsiderations],
                        ['ABES Cloud rate', (model) => model.abesCloudRate],
                        ['Example services', (model) => model.examples.join(', ')],
                      ].map(([label, render]) => (
                        <tr key={label} className="border-b border-white/[0.05]">
                          <td className="td-dark text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</td>
                          {result.comparison.map((model) => (
                            <td key={model.id} className={`td-dark ${model.recommended ? 'bg-blue-500/[0.05]' : ''}`}>{render(model)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
