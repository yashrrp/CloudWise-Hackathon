import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ListChecks, Network, Play, ShieldCheck } from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button, { buttonClass } from '../components/ui/Button';
import { Field, Select, Toggle } from '../components/ui/Form';
import { EmptyState, ErrorAlert, PageHeader, ScoreBar, Skeleton } from '../components/ui/Feedback';
import { getErrorMessage, recommendDeploymentModel } from '../services/api';
import { DEPLOYMENT_EXAMPLE, DEPLOYMENT_FORM } from '../utils/constants';

function formatEffects(effects) {
  return Object.entries(effects || {})
    .map(([model, points]) => `${model} ${points > 0 ? '+' : ''}${points}`)
    .join(' · ');
}

const TONES = ['blue', 'violet', 'cyan', 'emerald'];

export default function DeploymentAdvisor() {
  const [form, setForm] = useState({ ...DEPLOYMENT_EXAMPLE });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const run = async (payload) => {
    setLoading(true);
    setError(null);
    try {
      const data = await recommendDeploymentModel(payload);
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
    setForm({ ...DEPLOYMENT_EXAMPLE });
    run({ ...DEPLOYMENT_EXAMPLE });
  };

  const maxScore = result ? Math.max(1, ...Object.values(result.scores)) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cloud Deployment Model Advisor"
        description="Choose where the workload should run: Public, Private, Hybrid or Community cloud. The advisor weighs security, budget, data sensitivity, control, compliance and organisational rules, and lists every rule it uses."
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
            icon={Network}
            title="Your organisation's needs"
            subtitle="Seven questions and one workload flag. Data that must stay on campus rules out the public cloud."
          />
          <form onSubmit={onSubmit} className="space-y-4 px-5 pb-5 pt-4 sm:px-6">
            <div className="grid gap-4">
              {['security', 'budget', 'dataSensitivity', 'infraControl', 'scalability', 'compliance', 'orgRequirement'].map((key) => (
                <Field key={key} label={DEPLOYMENT_FORM[key].label}>
                  <Select
                    value={form[key]}
                    onChange={(event) => setField(key, event.target.value)}
                    options={DEPLOYMENT_FORM[key].options}
                  />
                </Field>
              ))}
            </div>

            <Toggle
              checked={form.dataOnCampus}
              onChange={(value) => setField('dataOnCampus', value)}
              label="Data must stay on campus"
              description="For example examination records or confidential research data that cannot leave the college network."
            />

            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="submit" loading={loading} icon={ShieldCheck} className="flex-1">
                Get recommendation
              </Button>
              <Button type="button" variant="secondary" icon={Play} onClick={useExample} disabled={loading}>
                Example
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              Computed by <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[11px] text-slate-300">POST /api/advisor/deployment-model</code> on the
              Express backend.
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
              icon={Network}
              title="Get a deployment-model recommendation"
              description="Describe security, budget and data needs, then click Get recommendation. Try the example inputs to see the balanced default (Hybrid cloud) and the rules behind it."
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
                <div className="border-b border-white/[0.06] bg-gradient-to-br from-violet-500/[0.10] via-transparent to-cyan-500/[0.08] px-5 py-5 sm:px-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="violet">Recommended deployment model</Badge>
                    <Badge tone="slate">Rule engine · {result.appliedRules.length} rule(s) matched</Badge>
                    <Badge tone="slate">Margin over runner-up: {result.margin} pts</Badge>
                  </div>
                  <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">{result.details.name}</h2>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">{result.details.tagline}</p>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">{result.details.description}</p>
                </div>

                <div className="grid gap-6 px-5 py-5 sm:px-6 lg:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Why this deployment</h3>
                    <ul className="mt-3 space-y-2.5">
                      {result.reasons.map((reason, index) => (
                        <li key={index} className="flex gap-2.5 text-sm leading-relaxed text-slate-200">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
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
                          tone={TONES[index % TONES.length]}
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
                        <span className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-violet-200">{formatEffects(rule.effects)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              </Card>

              {/* Details */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-white">Benefits</h3>
                  <ul className="mt-3 space-y-2">
                    {result.details.benefits.map((item) => (
                      <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-slate-300">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-white">Limitations</h3>
                  <ul className="mt-3 space-y-2">
                    {result.details.limitations.map((item) => (
                      <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-slate-300">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-white">Cost implications</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{result.details.costImplications}</p>
                  <h3 className="mt-4 text-sm font-semibold text-white">Security</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{result.details.security}</p>
                </Card>
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-white">Suitable use cases</h3>
                  <ul className="mt-3 space-y-2">
                    {result.details.useCases.map((item) => (
                      <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-slate-300">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <h3 className="mt-4 text-sm font-semibold text-white">Examples</h3>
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
                  title="Public vs Private vs Hybrid vs Community"
                  subtitle="Ownership, cost, security and scalability of all four deployment models. The recommended column is highlighted."
                />
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[980px] border-collapse">
                    <thead className="border-y border-white/[0.06] bg-white/[0.02]">
                      <tr>
                        <th className="th-dark w-40 text-left">Aspect</th>
                        {result.comparison.map((model) => (
                          <th key={model.id} className={`px-3 py-3 text-left align-top ${model.recommended ? 'bg-violet-500/[0.08]' : ''}`}>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold normal-case text-white">{model.name}</span>
                              {model.recommended ? <Badge tone="violet">Recommended</Badge> : null}
                            </div>
                            <span className="mt-1 block text-xs font-normal normal-case text-slate-500">{model.score} pts</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ['Ownership & where it runs', (model) => model.ownership],
                        ['Cost implications', (model) => model.costImplications],
                        ['Security', (model) => model.security],
                        ['Scalability', (model) => model.scalability],
                        ['Best for', (model) => model.bestFor],
                        ['Benefits', (model) => model.benefits.join('; ')],
                        ['Limitations', (model) => model.limitations.join('; ')],
                        ['Examples', (model) => model.examples.join(', ')],
                      ].map(([label, render]) => (
                        <tr key={label} className="border-b border-white/[0.05]">
                          <td className="td-dark text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</td>
                          {result.comparison.map((model) => (
                            <td key={model.id} className={`td-dark ${model.recommended ? 'bg-violet-500/[0.05]' : ''}`}>{render(model)}</td>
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
