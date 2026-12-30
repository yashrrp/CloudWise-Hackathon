export const DEFAULT_TEMPLATE = 'college-erp';

/** Fallback workload used on the Dashboard quick estimate. */
export const DASHBOARD_WORKLOAD = {
  users: 800,
  template: 'college-erp',
  storageGB: 100,
  dataOutGB: 50,
  needsOsControl: false,
  dataOnCampus: false,
};

export const CHART_COLORS = {
  blue: '#3B82F6',
  cyan: '#22D3EE',
  violet: '#8B5CF6',
  amber: '#F59E0B',
  emerald: '#34D399',
  rose: '#FB7185',
  slate: '#64748B',
};

export const COST_COLORS = {
  Compute: '#3B82F6',
  Storage: '#22D3EE',
  Transfer: '#8B5CF6',
};

export const OPTION_SHORT = {
  'iaas-ondemand': 'On-demand IaaS',
  'iaas-reserved': 'Reserved IaaS',
  paas: 'PaaS',
  saas: 'SaaS',
  'on-premise': 'On-premise',
};

// Values must match server/services/serviceModelAdvisor.js
export const SERVICE_FORM = {
  appType: {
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
  control: {
    label: 'Required control over infrastructure',
    options: [
      { value: 'low', label: 'Low — only app settings' },
      { value: 'medium', label: 'Medium — control the app, not the OS' },
      { value: 'high', label: 'High — OS-level / root control' },
    ],
  },
  expertise: {
    label: 'Technical expertise of the team',
    options: [
      { value: 'low', label: 'Low — little or no server skill' },
      { value: 'medium', label: 'Medium — can deploy code' },
      { value: 'high', label: 'High — can run servers and networks' },
    ],
  },
  budget: {
    label: 'Monthly budget',
    options: [
      { value: 'low', label: 'Low — keep spend small' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High — can invest in infrastructure' },
    ],
  },
  maintenance: {
    label: 'Who should maintain the platform',
    options: [
      { value: 'provider', label: 'The cloud provider' },
      { value: 'shared', label: 'Shared — provider runs the platform, we ship code' },
      { value: 'customer', label: 'Our own team' },
    ],
  },
  scalability: {
    label: 'Scalability requirement',
    options: [
      { value: 'low', label: 'Low — steady, small load' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High — large or spiky load' },
    ],
  },
  customization: {
    label: 'Customisation requirement',
    options: [
      { value: 'low', label: 'Low — standard features are enough' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High — deep customisation' },
    ],
  },
  infraPreference: {
    label: 'Infrastructure management preference',
    options: [
      { value: 'servers', label: 'We want to manage servers ourselves' },
      { value: 'code', label: 'We want to focus on code only' },
      { value: 'ready-app', label: 'We want a ready-to-use application' },
      { value: 'no-preference', label: 'No preference' },
    ],
  },
};

export const SERVICE_EXAMPLE = {
  appType: 'web-app',
  control: 'medium',
  expertise: 'medium',
  budget: 'low',
  maintenance: 'shared',
  scalability: 'high',
  customization: 'medium',
  infraPreference: 'code',
  needsOsControl: false,
};

// Values must match server/services/deploymentModelAdvisor.js
export const DEPLOYMENT_FORM = {
  security: {
    label: 'Security requirement',
    options: [
      { value: 'low', label: 'Low — standard protection is enough' },
      { value: 'medium', label: 'Medium — business data' },
      { value: 'high', label: 'High — sensitive data and strict controls' },
    ],
  },
  budget: {
    label: 'Budget',
    options: [
      { value: 'low', label: 'Low — pay only for what we use' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High — can buy infrastructure' },
    ],
  },
  dataSensitivity: {
    label: 'Data sensitivity',
    options: [
      { value: 'low', label: 'Low — public or non-sensitive data' },
      { value: 'medium', label: 'Medium — internal business data' },
      { value: 'high', label: 'High — confidential, personal or research data' },
    ],
  },
  infraControl: {
    label: 'Desired infrastructure control',
    options: [
      { value: 'low', label: 'Low — let the provider manage it' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High — we want to own and control it' },
    ],
  },
  scalability: {
    label: 'Scalability requirement',
    options: [
      { value: 'low', label: 'Low — steady load' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High — fast growth or spikes' },
    ],
  },
  compliance: {
    label: 'Compliance requirement',
    options: [
      { value: 'none', label: 'None specific' },
      { value: 'standard', label: 'Standard (for example ISO 27001)' },
      { value: 'strict', label: 'Strict (data residency, audits, sector rules)' },
    ],
  },
  orgRequirement: {
    label: 'Organisational requirement',
    options: [
      { value: 'single-org', label: 'One organisation only' },
      { value: 'shared-similar-orgs', label: 'Shared with similar organisations (e.g. a group of colleges)' },
      { value: 'campus-only', label: 'Must run on campus premises' },
      { value: 'public-reach', label: 'Global public reach' },
    ],
  },
};

export const DEPLOYMENT_EXAMPLE = {
  security: 'medium',
  budget: 'medium',
  dataSensitivity: 'medium',
  infraControl: 'medium',
  scalability: 'medium',
  compliance: 'standard',
  orgRequirement: 'single-org',
  dataOnCampus: false,
};

export const PARSER_EXAMPLES = [
  'Food delivery app for 2,500 users, 250 GB storage, 150 GB data out per month, needs OS-level control, data must stay on campus',
  'College ERP for 800 students, 100 GB storage, 50 GB data out, no OS control needed, public cloud is fine',
];
