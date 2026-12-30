import { Link } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Building2,
  Cloud,
  Cpu,
  Database,
  Gauge,
  Globe,
  IndianRupee,
  Layers,
  Lock,
  Network,
  Server,
  ShieldCheck,
  Users,
  Workflow,
  Zap,
} from 'lucide-react';
import Card, { CardHeader } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import { PageHeader } from '../components/ui/Feedback';
import { buttonClass } from '../components/ui/Button';

function SectionCard({ icon: Icon, title, subtitle, children }) {
  return (
    <Card>
      <CardHeader icon={Icon} title={title} subtitle={subtitle} />
      <div className="px-5 pb-5 pt-4 sm:px-6">{children}</div>
    </Card>
  );
}

function DataTable({ headers, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse">
        <thead>
          <tr className="border-b border-white/[0.08]">
            {headers.map((header) => (
              <th key={header} className="th-dark text-left">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-white/[0.05] align-top last:border-0">
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={`td-dark text-sm leading-relaxed ${cellIndex === 0 ? 'font-medium text-slate-100' : 'text-slate-400'}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WhereLink({ to, children }) {
  return (
    <Link to={to} className="font-medium text-cyan-300 underline-offset-2 hover:text-cyan-200 hover:underline">
      {children}
    </Link>
  );
}

const ESSENTIALS = [
  {
    name: 'On-demand self-service',
    definition: 'A consumer gets computing capacity by themselves, when they need it, without talking to a human provider.',
    where: (
      <>
        The two advisors, the cost calculator and the scaling simulator are fully self-service: you fill a form, press a button and the backend
        returns a result in milliseconds with no manual step. <WhereLink to="/calculator">Try the Cost Calculator</WhereLink>.
      </>
    ),
    code: 'POST /api/advisor/service-model, POST /api/estimate, POST /api/scaling/simulate',
  },
  {
    name: 'Broad network access',
    definition: 'Services are available over the network through standard devices such as browsers, laptops and phones.',
    where: (
      <>
        The React dashboard runs in any modern browser, works on mobile, and reaches the Express REST API over HTTPS. No local installation or
        direct database access is needed on the client.
      </>
    ),
    code: 'client (Vercel) → HTTPS → Express API (Render) → MongoDB Atlas',
  },
  {
    name: 'Resource pooling',
    definition: 'The provider’s computing resources are pooled to serve many consumers, who draw from the shared pool when needed.',
    where: (
      <>
        ABES Cloud is modelled as a shared pool: one official rate card defines Small, Medium and Large VMs and the PaaS instance, and every request
        draws from that same pool. Saved scenarios share one MongoDB collection.
      </>
    ),
    code: 'server/config/cloudwise.config.js, scenarios collection',
  },
  {
    name: 'Rapid elasticity',
    definition: 'Capacity can be added or released quickly, in some cases automatically, to match demand.',
    where: (
      <>
        The <WhereLink to="/simulator">24-hour auto-scaling simulator</WhereLink> grows the instance count when demand rises (scale-out, serving
        from the next hour) and removes idle instances when demand drops (scale-in). It shows the 1-hour scale-up delay as SLA breach hours.
      </>
    ),
    code: 'server/services/scalingEngine.js',
  },
  {
    name: 'Measured service',
    definition: 'Resource use is measured and reported, so the consumer pays only for what is used.',
    where: (
      <>
        The cost engine meters every hour of the day separately (instances × hourly rate × 24 × 30) and bills storage per GB-month and transfer per
        GB. The simulator reports the cost of every simulated hour.
      </>
    ),
    code: 'server/services/costEngine.js',
  },
];

const MODELS = [
  {
    name: 'IaaS',
    full: 'Infrastructure as a Service',
    icon: Server,
    tone: 'blue',
    what: 'Provider: physical servers, virtualisation, storage and network. Customer: operating system, runtime, applications, data and everything installed on the VM.',
    control: 'Highest — root / OS-level control. In CloudWise this is the “OS-level control needed” flag.',
    examples: 'ABES Cloud VMs, Amazon EC2, Azure Virtual Machines, Google Compute Engine',
    where: (
      <>
        On-demand IaaS (pay per VM-hour) and Reserved IaaS (40% off, billed for all 720 hours) compete in every estimate on the{' '}
        <WhereLink to="/calculator">Cost Calculator</WhereLink>.
      </>
    ),
  },
  {
    name: 'PaaS',
    full: 'Platform as a Service',
    icon: Layers,
    tone: 'cyan',
    what: 'Provider: servers, OS, runtime and scaling. Customer: application code, configuration and data.',
    control: 'Medium — you control the app, not the operating system.',
    examples: 'ABES Cloud PaaS instance, Heroku, Render, Google App Engine, Azure App Service',
    where: (
      <>
        Priced at ₹6 per instance-hour with 150 req/s capacity and “scales one instance at a time”. Always available for comparison; the cost
        engine marks it not suitable when OS-level control is required.
      </>
    ),
  },
  {
    name: 'SaaS',
    full: 'Software as a Service',
    icon: Cloud,
    tone: 'violet',
    what: 'Provider: everything from hardware to the application. Customer: only uses the software and manages its data and users.',
    control: 'Lowest — settings only.',
    examples: 'ABES Cloud subscription, Gmail, Microsoft 365, Salesforce, Zoom',
    where: (
      <>
        Priced at ₹150 per user per month with unlimited request capacity. The cost engine marks it not suitable when OS-level control is required.
      </>
    ),
  },
  {
    name: 'On-premise',
    full: 'Traditional IT (the comparison baseline)',
    icon: Building2,
    tone: 'amber',
    what: 'Customer: servers, power, cooling, OS, runtime, applications and data — everything.',
    control: 'Full — but you pay capital cost and upkeep and you cannot scale in an hour.',
    examples: 'College server room in the ABES campus',
    where: (
      <>
        Modelled as ₹2,40,000 per server over 36 months plus ₹3,000 monthly upkeep, one server = VM Large (400 req/s, 70% target = 280 req/s).
        It is the baseline for the <WhereLink to="/calculator">break-even month</WhereLink>.
      </>
    ),
  },
];

const DEPLOYMENTS = [
  {
    name: 'Public Cloud',
    icon: Globe,
    tone: 'blue',
    text: 'Shared provider infrastructure open to any customer over the internet. Cheapest and most elastic; least exclusive control.',
    examples: 'ABES Cloud (shared), AWS, Azure, Google Cloud',
    fit: 'Low sensitivity, elastic load, small budget. Marked not suitable for data that must stay on campus.',
  },
  {
    name: 'Private Cloud',
    icon: Lock,
    tone: 'emerald',
    text: 'Cloud infrastructure operated for one organisation only, on-premise or hosted. Highest control and compliance; highest cost and skill need.',
    examples: 'College-owned virtualisation cluster, dedicated hosted private cloud',
    fit: 'Strict security, compliance or control needs for one organisation.',
  },
  {
    name: 'Hybrid Cloud',
    icon: Network,
    tone: 'cyan',
    text: 'Two or more distinct clouds joined by technology that lets data and apps move between them. Keeps sensitive data private and bursts the rest to public cloud.',
    examples: 'ERP data on campus + public cloud for the student portal',
    fit: 'Sensitive data with a need for public scalability or reach.',
  },
  {
    name: 'Community Cloud',
    icon: Users,
    tone: 'violet',
    text: 'Shared by several organisations with common goals, policies and compliance needs. Shared cost and shared rules.',
    examples: 'A group of colleges sharing one examination or ERP platform',
    fit: 'Similar organisations that want to share cost and governance.',
  },
];

const ECONOMICS = [
  ['Capital vs operating cost', 'On-premise is a one-time capital cost (₹2,40,000 per server) spread over 36 months plus ₹3,000 monthly upkeep. ABES Cloud options are pay-as-you-go operating cost.'],
  ['Economies of scale', 'A provider serves many customers from one pooled infrastructure, so its unit price (for example ₹4 per VM-hour) can be far below the full cost of owning a server.'],
  ['Elasticity saves waste', 'Fixed-for-peak provisioning pays for peak capacity all day. The simulator measures the unused share as over-provisioning waste % and the rupee saving from scaling.'],
  ['Reserved vs on-demand', 'Reserved IaaS costs 40% less per hour but is billed for all 720 hours. It wins when the workload is steady; on-demand wins when the curve has deep valleys.'],
  ['Mixed plan', 'Reserved base for the always-needed instances + on-demand for the peaks. The engine checks every reserved count and keeps the cheapest split.'],
  ['Break-even', 'On-premise becomes cheaper only after its one-time cost is recovered. The calculator finds the month when cumulative on-premise cost falls below the cloud option.'],
];

const SCALING_TERMS = [
  ['Scale-out (horizontal)', 'Add more instances. CloudWise launches new instances, but they serve traffic only from the next hour (1-hour scale-up delay).'],
  ['Scale-up (vertical)', 'Give one instance more CPU or RAM (for example Small → Medium → Large VM). CloudWise compares all three VM sizes in the cost engine.'],
  ['Scale-in', 'Remove idle instances. CloudWise stops them in the same hour, which lowers the next hour’s cost.'],
  ['Target utilisation', 'Official 70% per instance. Instances needed = ceiling(rps ÷ (capacity × 0.70)), never below 1.'],
  ['SLA breach hour', 'Fewer instances running than needed, so traffic is served above the 70% target. Cause: scale-up delay or the maximum-instances cap.'],
  ['Cooldown and step limits', 'Optional policy controls that limit how fast the fleet changes; they reduce thrashing but can also delay scale-out.'],
];

export default function Concepts() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="About Cloud Computing"
        description="Every Cloud Computing idea from Units 1–3, connected to the exact CloudWise feature, API or screen where you can see it in action. Nothing here is only a definition."
        actions={
          <Link to="/how-we-decide" className={buttonClass('secondary', 'md')}>
            <BookOpen className="h-4 w-4" /> See the exact rules
          </Link>
        }
      />

      {/* Five essential characteristics */}
      <SectionCard
        icon={Zap}
        title="The five essential characteristics of cloud computing"
        subtitle="NIST definition. Each row names the characteristic, its meaning, and how CloudWise demonstrates it in working code."
      >
        <div className="space-y-4">
          {ESSENTIALS.map((item) => (
            <div key={item.name} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-white">{item.name}</h3>
                <Badge tone="cyan">Implemented</Badge>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{item.definition}</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                <span className="font-semibold text-cyan-200">In CloudWise: </span>
                {item.where}
              </p>
              <code className="mt-2 block rounded-lg border border-white/[0.06] bg-[#050914] px-3 py-2 text-[11px] text-slate-400">
                {item.code}
              </code>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Service models */}
      <SectionCard
        icon={Layers}
        title="Service models: IaaS vs PaaS vs SaaS (and on-premise)"
        subtitle="Who manages what is the key difference. The Cloud Advisor scores all three service models from your answers."
      >
        <DataTable
          headers={['Model', 'What the provider manages / what you manage', 'Control', 'Real-world examples', 'Where in CloudWise']}
          rows={MODELS.map((model) => [
            <span key="name" className="flex items-center gap-2">
              <model.icon className="h-4 w-4 text-cyan-300" />
              <span>
                {model.name}
                <span className="block text-[11px] font-normal text-slate-500">{model.full}</span>
              </span>
            </span>,
            model.what,
            model.control,
            model.examples,
            model.where,
          ])}
        />
        <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm leading-relaxed text-slate-400">
          <span className="font-semibold text-white">Rule of thumb: </span>
          the more you want to control, the closer you move to IaaS or on-premise and the more you manage yourself. The less you want to manage,
          the more you move to PaaS or SaaS and the less control you get. The{' '}
          <WhereLink to="/advisor">Cloud Service Model Advisor</WhereLink> turns these trade-offs into a transparent score.
        </div>
      </SectionCard>

      {/* Deployment models */}
      <SectionCard
        icon={Network}
        title="Deployment models: Public, Private, Hybrid, Community"
        subtitle="The deployment model answers where the cloud runs and who shares it. The Deployment Advisor scores all four."
      >
        <div className="grid gap-4 md:grid-cols-2">
          {DEPLOYMENTS.map((model) => (
            <div key={model.name} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-500/10 text-cyan-300">
                  <model.icon className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-semibold text-white">{model.name}</h3>
                <Badge tone={model.tone}>Model</Badge>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{model.text}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">Examples: {model.examples}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                <span className="font-semibold text-cyan-200">Good fit: </span>
                {model.fit}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm leading-relaxed text-slate-400">
          The “data must stay on campus” question links the two tools: in the <WhereLink to="/deployment">Deployment Advisor</WhereLink> it pushes
          the score toward Private, Hybrid or Community, and in the <WhereLink to="/calculator">Cost Calculator</WhereLink> it marks every public
          cloud option as not suitable.
        </p>
      </SectionCard>

      {/* Virtualization and pooling */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          icon={Cpu}
          title="Virtualization"
          subtitle="One physical machine is divided into isolated virtual machines by a hypervisor. The VM is the unit CloudWise prices and scales."
        >
          <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
            <li>• Rate card VMs: Small (2 vCPU, 4 GB, 100 req/s, ₹4/h), Medium (4 vCPU, 8 GB, 200 req/s, ₹8/h), Large (8 vCPU, 16 GB, 400 req/s, ₹16/h).</li>
            <li>• The rate per unit of capacity is the same (₹0.04 per req/s per hour), so the cost of a VM is proportional to its size.</li>
            <li>• An on-premise server is treated as one VM Large, which keeps the on-premise comparison fair.</li>
            <li>• Virtualization is what makes rapid elasticity possible: new VMs can be started in minutes instead of buying servers.</li>
          </ul>
          <p className="mt-3 text-sm text-slate-400">
            See the VM size table in every estimate on the <WhereLink to="/calculator">Cost Calculator</WhereLink>.
          </p>
        </SectionCard>

        <SectionCard
          icon={Database}
          title="Resource pooling and multi-tenancy"
          subtitle="Consumers share a pool of resources without knowing exactly which physical machine serves them."
        >
          <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
            <li>• ABES Cloud’s VM and PaaS instances form one shared pool defined by a single rate card file.</li>
            <li>• On-demand and reserved prices come from the same pool; reserved is the same capacity bought in bulk at 40% off for 720 hours.</li>
            <li>• In the simulator, every instance is interchangeable: only the count and the hourly rate matter.</li>
            <li>• CloudWise itself is multi-tenant in the same way: one Express API and one MongoDB collection serve every visitor, and each scenario is isolated by its own ID.</li>
          </ul>
        </SectionCard>
      </div>

      {/* Cloud economics */}
      <SectionCard
        icon={IndianRupee}
        title="Cloud economics"
        subtitle="Why the cheapest bill is not always the cheapest option, and why owning hardware can save money in the long run."
      >
        <DataTable headers={['Idea', 'How it works and where you see it']} rows={ECONOMICS.map(([name, text]) => [name, text])} />
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Link to="/calculator" className={buttonClass('outline', 'md')}>
            Cost Calculator
          </Link>
          <Link to="/how-we-decide" className={buttonClass('secondary', 'md')}>
            Exact cost formulas
          </Link>
          <Link to="/reports" className={buttonClass('secondary', 'md')}>
            Saved reports
          </Link>
        </div>
      </SectionCard>

      {/* Elasticity and scaling */}
      <SectionCard
        icon={Activity}
        title="Elasticity, auto-scaling and measured service"
        subtitle="How the simulator turns the ideas of rapid elasticity and measured service into a 24-hour timeline."
      >
        <DataTable headers={['Term', 'Meaning in CloudWise']} rows={SCALING_TERMS} />
        <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm leading-relaxed text-slate-400">
          <span className="font-semibold text-white">Why elasticity optimises cost: </span>
          a fixed plan buys for the peak hour and pays for it 24 times a day. An elastic plan follows the curve and pays only for the instances it
          needs. The price of elasticity is the 1-hour scale-up delay: a sudden jump becomes an SLA breach hour. The{' '}
          <WhereLink to="/simulator">Scaling Simulator</WhereLink> shows both sides — rupees saved and breach hours — so the trade-off is visible
          instead of hidden.
        </div>
      </SectionCard>

      {/* Security & architecture */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          icon={ShieldCheck}
          title="Security, reliability and shared responsibility"
          subtitle="Concepts from the cloud security and architecture units, as used by this project."
        >
          <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
            <li>• Shared responsibility: in IaaS the provider secures the physical layer and you secure the OS upward; in PaaS the provider also covers the runtime; in SaaS you mainly protect your data and users.</li>
            <li>• Least exposure: secrets live only in environment variables; the browser never receives database credentials and never talks to MongoDB directly.</li>
            <li>• Input validation on the server: every API request is validated before an engine runs, so bad data cannot corrupt stored scenarios.</li>
            <li>• Rate limiting (600 requests per 15 minutes per IP) slows abuse of the free-tier API.</li>
            <li>• Fail-safe storage: if the database is unreachable, the API falls back to an in-memory store and says so in /health, so the demo still works while the limitation stays visible.</li>
          </ul>
        </SectionCard>

        <SectionCard
          icon={Gauge}
          title="Performance, availability and free-tier reality"
          subtitle="What the architecture does to stay fast and available at zero cost."
        >
          <ul className="space-y-2.5 text-sm leading-relaxed text-slate-300">
            <li>• The engines are pure, deterministic functions: the same input always returns the same output, which makes them fast and testable.</li>
            <li>• The React app is a static bundle served from Vercel’s CDN; the Express API is stateless, so any instance can serve any request.</li>
            <li>• Render’s free web service sleeps after 15 idle minutes and needs up to a minute to wake. The frontend shows a “Waking API” notice and retries automatically instead of hiding the delay.</li>
            <li>• MongoDB Atlas M0 (free tier) stores the scenarios; indexes on createdAt keep the newest-first list fast.</li>
            <li>• Measured service is also honest about limits: the simulator is a model, not a live load test, and every result is labelled as simulated data.</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/settings" className={buttonClass('secondary', 'sm')}>
              <Workflow className="h-3.5 w-3.5" /> Check API health
            </Link>
            <Link to="/deployment" className={buttonClass('secondary', 'sm')}>
              Deployment Advisor
            </Link>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
