'use strict';

/**
 * Service-model advisor: transparent weighted rules -> IaaS / PaaS / SaaS.
 * Every rule below is executed by recommendServiceModel() and listed as-is on
 * the "How we decide" page (GET /api/advisor/rules). No random or hard-coded winners.
 */

const MODEL_ORDER = ['IaaS', 'PaaS', 'SaaS'];
const TIE_BREAK_ORDER = ['PaaS', 'IaaS', 'SaaS'];

const SERVICE_INPUTS = Object.freeze([
  {
    key: 'appType',
    label: 'Application type',
    options: [
      { value: 'web-app', label: 'Web app you build' },
      { value: 'mobile-backend', label: 'Mobile app backend / API' },
      { value: 'erp-crm', label: 'Ready-made business app (ERP / CRM / email)' },
      { value: 'internal-tool', label: 'Small internal business tool' },
      { value: 'data-analytics', label: 'Data analytics / big data' },
      { value: 'ml-ai', label: 'Machine learning / AI workload' },
      { value: 'website', label: 'Marketing website / blog' },
      { value: 'custom-legacy', label: 'Custom or legacy app needing full server control' },
      { value: 'other', label: 'Other' },
    ],
  },
  {
    key: 'control',
    label: 'Required control over infrastructure',
    options: [
      { value: 'low', label: 'Low - only app settings' },
      { value: 'medium', label: 'Medium - control the app, not the OS' },
      { value: 'high', label: 'High - OS-level / root control' },
    ],
  },
  {
    key: 'expertise',
    label: 'Technical expertise of the team',
    options: [
      { value: 'low', label: 'Low - little or no server skill' },
      { value: 'medium', label: 'Medium - can deploy code' },
      { value: 'high', label: 'High - can run servers and networks' },
    ],
  },
  {
    key: 'budget',
    label: 'Monthly budget',
    options: [
      { value: 'low', label: 'Low - keep spend small' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High - can invest in infrastructure' },
    ],
  },
  {
    key: 'maintenance',
    label: 'Who should maintain the platform',
    options: [
      { value: 'provider', label: 'The cloud provider' },
      { value: 'shared', label: 'Shared - provider runs the platform, we ship code' },
      { value: 'customer', label: 'Our own team' },
    ],
  },
  {
    key: 'scalability',
    label: 'Scalability requirement',
    options: [
      { value: 'low', label: 'Low - steady, small load' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High - large or spiky load' },
    ],
  },
  {
    key: 'customization',
    label: 'Customisation requirement',
    options: [
      { value: 'low', label: 'Low - standard features are enough' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High - deep customisation' },
    ],
  },
  {
    key: 'infraPreference',
    label: 'Infrastructure management preference',
    options: [
      { value: 'servers', label: 'We want to manage servers ourselves' },
      { value: 'code', label: 'We want to focus on code only' },
      { value: 'ready-app', label: 'We want a ready-to-use application' },
      { value: 'no-preference', label: 'No preference' },
    ],
  },
  {
    key: 'needsOsControl',
    label: 'OS-level control needed',
    options: [
      { value: true, label: 'Yes' },
      { value: false, label: 'No' },
    ],
  },
]);

const SERVICE_MODELS = Object.freeze({
  IaaS: Object.freeze({
    id: 'IaaS',
    name: 'Infrastructure as a Service',
    abbreviation: 'IaaS',
    tagline: 'Rent virtual machines and storage; you manage the OS and everything above it.',
    description:
      'The provider supplies virtual machines, storage and network from a shared pool. Your team installs and patches the operating system, runs middleware and controls the whole software stack. It gives the highest control and the most responsibility.',
    controlLevel: 'Highest - full OS-level and network control.',
    flexibility: 'Very high - install any operating system or software stack.',
    maintenance:
      'Customer maintains the OS, middleware and apps. The provider maintains physical servers, the virtualisation layer, network, storage hardware and the data centre.',
    scalability: 'High - you add or remove VMs on demand and configure the auto-scaling rules yourself.',
    costConsiderations:
      'Pay per hour per VM. In the ABES Cloud rate card IaaS is the cheapest option per unit of capacity, but idle VMs still cost money. Reserved VMs cost 40% less if the load is steady.',
    abesCloudRate: 'Rs 4 / Rs 8 / Rs 16 per hour (Small / Medium / Large); Reserved: 40% off, all 720 hours billed.',
    customerManages: ['Operating system and security patches', 'Middleware and runtime', 'Application code and data', 'Auto-scaling rules and firewall inside the VM'],
    providerManages: ['Physical servers and data centre', 'Virtualisation layer (hypervisor)', 'Network and storage hardware', 'Power, cooling and physical security'],
    advantages: ['Maximum control over the software stack', 'Can lift and shift legacy applications', 'Three VM sizes give fine-grained capacity', 'Reserved pricing gives a 40% discount'],
    disadvantages: ['You patch and secure the OS yourself', 'You must set up scaling, backup and monitoring', 'Idle instances still cost money', 'Needs stronger technical skill'],
    examples: ['Amazon EC2', 'Azure Virtual Machines', 'Google Compute Engine', 'ABES Cloud IaaS VM (in this app)'],
    typicalUseCases: ['Legacy lift-and-shift', 'Custom OS or kernel needs', 'Workloads that need root access'],
  }),
  PaaS: Object.freeze({
    id: 'PaaS',
    name: 'Platform as a Service',
    abbreviation: 'PaaS',
    tagline: 'Deploy code to a managed platform; the provider runs the servers and the OS.',
    description:
      'The provider supplies a managed runtime: servers, operating system, patching and scaling are handled for you. Your team ships application code and data. It is the middle ground between control and convenience.',
    controlLevel: 'Medium - control over the app and its settings, not the operating system.',
    flexibility: 'Medium - works with the languages and services the platform supports.',
    maintenance:
      'Shared responsibility. The provider manages servers, OS, runtime and patching. The customer manages code, data and configuration.',
    scalability: 'Automatic - the platform adds or removes app instances as traffic changes (one at a time in the ABES rate card).',
    costConsiderations:
      'Rs 6 per hour per PaaS instance (150 req/s each; 70% target = 105 req/s). You pay only for the instances needed each hour. Storage and transfer are billed separately. No server administration cost.',
    abesCloudRate: 'Rs 6 per instance-hour, scales one instance at a time.',
    customerManages: ['Application code', 'Data and configuration', 'Access control inside the app'],
    providerManages: ['Servers and operating system', 'Runtime, patching and middleware', 'Scaling of app instances', 'Network and storage hardware'],
    advantages: ['Focus on code, not servers', 'Built-in scaling and patching', 'Usually cheaper than SaaS for many users', 'Faster to ship new features'],
    disadvantages: ['No OS-level control', 'Limited to supported runtimes', 'Can cost more than IaaS when load is steady and low'],
    examples: ['Google App Engine', 'Azure App Service', 'Heroku', 'ABES Cloud PaaS instance (in this app)'],
    typicalUseCases: ['Web and mobile backends', 'APIs and microservices', 'Teams without operations staff'],
  }),
  SaaS: Object.freeze({
    id: 'SaaS',
    name: 'Software as a Service',
    abbreviation: 'SaaS',
    tagline: 'Use a ready-made application over the browser; the provider runs everything.',
    description:
      'The provider delivers a finished application that users open in a browser. You manage only users, data and settings. Control and customisation are the lowest, while maintenance effort is almost zero.',
    controlLevel: 'Lowest - only settings inside the application.',
    flexibility: 'Low - you adapt your process to the product.',
    maintenance: 'Provider maintains the whole stack. The customer manages users, data and app settings only.',
    scalability: 'Handled by the provider. In the ABES rate card SaaS has unlimited request capacity.',
    costConsiderations:
      'Rs 150 per user per month with unlimited capacity. Cheap for a few users, costly at scale (800 users = Rs 1,20,000 a month). Storage and transfer are billed separately.',
    abesCloudRate: 'Rs 150 per user per month, unlimited capacity.',
    customerManages: ['User accounts and permissions', 'Business data entered into the app', 'App-level settings'],
    providerManages: ['Application and its updates', 'Servers, OS and runtime', 'Scaling, security patches and uptime'],
    advantages: ['No technical skill needed', 'Ready to use immediately', 'Provider handles updates, uptime and scaling', 'Predictable per-user pricing'],
    disadvantages: ['Least control and customisation', 'Per-user cost grows quickly with users', 'Data lives with the provider', 'Hard to integrate or extend'],
    examples: ['Google Workspace', 'Microsoft 365', 'Salesforce', 'Zoom'],
    typicalUseCases: ['Email, documents and collaboration', 'Ready-made ERP/CRM for small teams', 'A few non-technical users'],
  }),
});

/**
 * Every rule: when it matches an input, its points are added to each model's score.
 */
const SERVICE_RULES = Object.freeze([
  // Application type
  { id: 'app-erp-crm', input: 'appType', when: 'Application type is a ready-made business app (ERP / CRM)', match: (i) => i.appType === 'erp-crm', effects: { SaaS: 25 } },
  { id: 'app-website', input: 'appType', when: 'Application type is a marketing website / blog', match: (i) => i.appType === 'website', effects: { SaaS: 14, PaaS: 4 } },
  { id: 'app-internal-tool', input: 'appType', when: 'Application type is a small internal business tool', match: (i) => i.appType === 'internal-tool', effects: { SaaS: 10, PaaS: 4 } },
  { id: 'app-web-app', input: 'appType', when: 'Application type is a web app the team builds', match: (i) => i.appType === 'web-app', effects: { PaaS: 12, IaaS: 4 } },
  { id: 'app-mobile-backend', input: 'appType', when: 'Application type is a mobile app backend / API', match: (i) => i.appType === 'mobile-backend', effects: { PaaS: 12, IaaS: 4 } },
  { id: 'app-data-analytics', input: 'appType', when: 'Application type is data analytics / big data', match: (i) => i.appType === 'data-analytics', effects: { IaaS: 12, PaaS: 4 } },
  { id: 'app-ml-ai', input: 'appType', when: 'Application type is a machine learning / AI workload', match: (i) => i.appType === 'ml-ai', effects: { IaaS: 12, PaaS: 2 } },
  { id: 'app-custom-legacy', input: 'appType', when: 'Application type is a custom or legacy app needing full server control', match: (i) => i.appType === 'custom-legacy', effects: { IaaS: 22 } },

  // Required control over infrastructure
  { id: 'control-high', input: 'control', when: 'High control over infrastructure is required', match: (i) => i.control === 'high', effects: { IaaS: 30 } },
  { id: 'control-medium', input: 'control', when: 'Medium control (app, not OS) is required', match: (i) => i.control === 'medium', effects: { PaaS: 12 } },
  { id: 'control-low', input: 'control', when: 'Low control (only app settings) is enough', match: (i) => i.control === 'low', effects: { SaaS: 12 } },

  // Technical expertise
  { id: 'expertise-low', input: 'expertise', when: 'The team has low technical expertise', match: (i) => i.expertise === 'low', effects: { SaaS: 18, PaaS: 6 } },
  { id: 'expertise-medium', input: 'expertise', when: 'The team has medium technical expertise', match: (i) => i.expertise === 'medium', effects: { PaaS: 12 } },
  { id: 'expertise-high', input: 'expertise', when: 'The team has high technical expertise', match: (i) => i.expertise === 'high', effects: { IaaS: 8 } },

  // Budget
  { id: 'budget-low', input: 'budget', when: 'The monthly budget is low', match: (i) => i.budget === 'low', effects: { PaaS: 8, SaaS: 4 } },
  { id: 'budget-high', input: 'budget', when: 'The monthly budget is high', match: (i) => i.budget === 'high', effects: { IaaS: 5 } },

  // Maintenance responsibility
  { id: 'maintenance-customer', input: 'maintenance', when: 'Our own team maintains the platform', match: (i) => i.maintenance === 'customer', effects: { IaaS: 28 } },
  { id: 'maintenance-shared', input: 'maintenance', when: 'Maintenance is shared: the provider runs the platform, we ship code', match: (i) => i.maintenance === 'shared', effects: { PaaS: 18 } },
  { id: 'maintenance-provider', input: 'maintenance', when: 'The cloud provider maintains the platform', match: (i) => i.maintenance === 'provider', effects: { SaaS: 20, PaaS: 6 } },

  // Scalability
  { id: 'scalability-high', input: 'scalability', when: 'Scalability requirement is high', match: (i) => i.scalability === 'high', effects: { PaaS: 10, IaaS: 8, SaaS: 4 } },
  { id: 'scalability-medium', input: 'scalability', when: 'Scalability requirement is medium', match: (i) => i.scalability === 'medium', effects: { PaaS: 3 } },

  // Customisation
  { id: 'customization-high', input: 'customization', when: 'Customisation requirement is high', match: (i) => i.customization === 'high', effects: { IaaS: 22 } },
  { id: 'customization-medium', input: 'customization', when: 'Customisation requirement is medium', match: (i) => i.customization === 'medium', effects: { PaaS: 5 } },
  { id: 'customization-low', input: 'customization', when: 'Customisation requirement is low', match: (i) => i.customization === 'low', effects: { SaaS: 10 } },

  // Infrastructure management preference
  { id: 'infra-servers', input: 'infraPreference', when: 'The team wants to manage servers itself', match: (i) => i.infraPreference === 'servers', effects: { IaaS: 25 } },
  { id: 'infra-code', input: 'infraPreference', when: 'The team wants to focus on code only', match: (i) => i.infraPreference === 'code', effects: { PaaS: 22 } },
  { id: 'infra-ready-app', input: 'infraPreference', when: 'The team wants a ready-to-use application', match: (i) => i.infraPreference === 'ready-app', effects: { SaaS: 28 } },

  // OS-level control flag from the workload form
  { id: 'os-control-needed', input: 'needsOsControl', when: 'OS-level control is needed', match: (i) => i.needsOsControl === true, effects: { IaaS: 35, PaaS: -10, SaaS: -30 } },
]);

function recommendServiceModel(input) {
  const scores = { IaaS: 0, PaaS: 0, SaaS: 0 };
  const applied = [];

  for (const rule of SERVICE_RULES) {
    if (rule.match(input)) {
      applied.push({ id: rule.id, input: rule.input, when: rule.when, effects: rule.effects });
      for (const model of MODEL_ORDER) {
        if (typeof rule.effects[model] === 'number') scores[model] += rule.effects[model];
      }
    }
  }

  const ranking = [...MODEL_ORDER].sort(
    (a, b) => scores[b] - scores[a] || TIE_BREAK_ORDER.indexOf(a) - TIE_BREAK_ORDER.indexOf(b)
  );
  const recommended = ranking[0];
  const runnerUp = ranking[1];

  const winnerRules = applied
    .filter((rule) => (rule.effects[recommended] || 0) > 0)
    .sort((a, b) => (b.effects[recommended] || 0) - (a.effects[recommended] || 0));

  const reasons = winnerRules
    .slice(0, 5)
    .map((rule) => `${rule.when} (+${rule.effects[recommended]} points for ${recommended}).`);

  const supportingFacts = [];
  if (input.needsOsControl) supportingFacts.push('OS-level control was requested, which only IaaS gives among the three models.');
  if (input.appType === 'erp-crm' || input.infraPreference === 'ready-app') {
    supportingFacts.push('The workload suits a ready-made application, so SaaS scores well.');
  }

  if (reasons.length === 0) {
    reasons.push(`No rule gives a strong preference, so the balanced default ${recommended} is chosen by the tie-break order.`);
  }

  return {
    recommended,
    recommendedName: SERVICE_MODELS[recommended].name,
    scores,
    ranking,
    runnerUp,
    margin: scores[recommended] - scores[runnerUp],
    reasons,
    supportingFacts,
    appliedRules: applied.map((rule) => ({
      ...rule,
      effectOnWinner: rule.effects[recommended] || 0,
    })),
    tieBreakOrder: TIE_BREAK_ORDER,
    inputs: input,
    details: SERVICE_MODELS[recommended],
    comparison: MODEL_ORDER.map((model) => ({
      ...SERVICE_MODELS[model],
      score: scores[model],
      recommended: model === recommended,
    })),
  };
}

module.exports = {
  SERVICE_MODELS,
  SERVICE_RULES,
  SERVICE_INPUTS,
  TIE_BREAK_ORDER,
  recommendServiceModel,
};
