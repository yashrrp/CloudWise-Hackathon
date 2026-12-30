'use strict';

/**
 * Deployment-model advisor: transparent weighted rules ->
 * Public / Private / Hybrid / Community cloud.
 * Every rule below is executed by recommendDeploymentModel() and listed as-is
 * on the "How we decide" page (GET /api/advisor/rules).
 */

const MODEL_ORDER = ['Public', 'Private', 'Hybrid', 'Community'];
const TIE_BREAK_ORDER = ['Hybrid', 'Public', 'Private', 'Community'];

const DEPLOYMENT_INPUTS = Object.freeze([
  {
    key: 'security',
    label: 'Security requirement',
    options: [
      { value: 'low', label: 'Low - standard protection is enough' },
      { value: 'medium', label: 'Medium - business data' },
      { value: 'high', label: 'High - sensitive data and strict controls' },
    ],
  },
  {
    key: 'budget',
    label: 'Budget',
    options: [
      { value: 'low', label: 'Low - pay only for what we use' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High - can buy infrastructure' },
    ],
  },
  {
    key: 'dataSensitivity',
    label: 'Data sensitivity',
    options: [
      { value: 'low', label: 'Low - public or non-sensitive data' },
      { value: 'medium', label: 'Medium - internal business data' },
      { value: 'high', label: 'High - confidential, personal or research data' },
    ],
  },
  {
    key: 'infraControl',
    label: 'Desired infrastructure control',
    options: [
      { value: 'low', label: 'Low - let the provider manage it' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High - we want to own and control it' },
    ],
  },
  {
    key: 'scalability',
    label: 'Scalability requirement',
    options: [
      { value: 'low', label: 'Low - steady load' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High - fast growth or spikes' },
    ],
  },
  {
    key: 'compliance',
    label: 'Compliance requirement',
    options: [
      { value: 'none', label: 'None specific' },
      { value: 'standard', label: 'Standard (for example ISO 27001)' },
      { value: 'strict', label: 'Strict (data residency, audits, sector rules)' },
    ],
  },
  {
    key: 'orgRequirement',
    label: 'Organisational requirement',
    options: [
      { value: 'single-org', label: 'One organisation only' },
      { value: 'shared-similar-orgs', label: 'Shared with similar organisations (for example a group of colleges)' },
      { value: 'campus-only', label: 'Must run on campus premises' },
      { value: 'public-reach', label: 'Global public reach' },
    ],
  },
  {
    key: 'dataOnCampus',
    label: 'Data must stay on campus',
    options: [
      { value: true, label: 'Yes' },
      { value: false, label: 'No' },
    ],
  },
]);

const DEPLOYMENT_MODELS = Object.freeze({
  Public: Object.freeze({
    id: 'Public',
    name: 'Public Cloud',
    tagline: 'Shared provider infrastructure, open to everyone, billed pay-as-you-go.',
    description:
      'The cloud provider owns the data centre and serves many customers from the same pool of resources (resource pooling). You rent virtual machines, platforms or software and pay only for what you use.',
    ownership: 'Provider-owned. Many tenants share the same physical resources, isolated by software (virtualisation).',
    costImplications: 'Lowest upfront cost and no hardware to buy. Pay per hour, per instance or per user. Very elastic: cost follows usage.',
    security: 'Shared responsibility model. Strong tools exist, but the physical layer is shared and you control less of it directly.',
    scalability: 'Very high. Provider capacity is available on demand; scale up and down with traffic.',
    bestFor: 'Startups, public web applications, variable workloads and low budgets.',
    benefits: ['No upfront hardware cost', 'Elastic capacity on demand', 'Provider handles the data centre and physical security', 'Access from anywhere over the internet'],
    limitations: ['Less direct control over hardware', 'Data leaves the campus', 'Recurring costs continue for as long as you use it', 'Shared infrastructure needs careful access controls'],
    useCases: ['Public web and mobile apps', 'Startups and incubation-cell products with spiky demand', 'Test and development environments'],
    examples: ['Amazon Web Services', 'Microsoft Azure', 'Google Cloud', 'ABES Cloud public options (this app)'],
  }),
  Private: Object.freeze({
    id: 'Private',
    name: 'Private Cloud',
    tagline: 'Cloud infrastructure dedicated to one organisation, on campus or hosted for it.',
    description:
      'The infrastructure is used by one organisation only. It can run in the campus server room or be hosted by a vendor for that organisation, with cloud-style management and self-service.',
    ownership: 'Single organisation owns or dedicates the infrastructure. No other tenant shares the hardware.',
    costImplications: 'High upfront cost (Rs 2,40,000 per server over 36 months) plus Rs 3,000 per month for power and upkeep. Long-term cost is predictable for steady high load, but peaks need more hardware.',
    security: 'Highest. Dedicated hardware, full control over the network and physical access, and data can stay on campus.',
    scalability: 'Limited by the hardware you bought. A spike needs more servers, which takes days or weeks to buy.',
    bestFor: 'Sensitive data, strict compliance, legacy systems and data that must stay on campus.',
    benefits: ['Full control over hardware and network', 'Data stays inside the organisation', 'Easier to meet strict compliance rules', 'Predictable long-term cost'],
    limitations: ['Large upfront investment', 'Limited elasticity for spikes', 'The organisation must run and maintain the data centre', 'Slower to adopt new services'],
    useCases: ['Examination and student records that must stay on campus', 'Research with confidential data', 'Legacy ERP on campus servers', 'ABES Cloud on-premise server comparison (this app)'],
    examples: ['Campus server room', 'VMware private cloud', 'OpenStack private cloud'],
  }),
  Hybrid: Object.freeze({
    id: 'Hybrid',
    name: 'Hybrid Cloud',
    tagline: 'Private infrastructure plus public cloud, joined together and used for different jobs.',
    description:
      'A mix of private infrastructure and public cloud that work together. Sensitive data or steady base load stays on campus while bursts, public websites or new experiments run in the public cloud.',
    ownership: 'Mixed. The organisation owns the private part and rents the public part.',
    costImplications: 'Balances both models: keep the sensitive base on campus and pay public-cloud prices only for peaks and public-facing parts.',
    security: 'High for data kept private; the public part follows the provider shared responsibility model. Needs clear data classification and secure links.',
    scalability: 'High. Burst to the public cloud when demand grows, keep sensitive core services private.',
    bestFor: 'Apps that must keep data on campus but have unpredictable peaks or public-facing parts.',
    benefits: ['Keeps sensitive data on campus', 'Bursts to the public cloud for peaks', 'Avoids buying hardware only for rare peaks', 'Step-by-step cloud migration'],
    limitations: ['More complex architecture and networking', 'Two sets of tools and skills', 'Data movement between cloud and campus needs care'],
    useCases: ['Campus ERP on private servers with cloud burst for results day', 'Incubation startup keeping a private database and a public website', 'Big data processing that bursts to public cloud'],
    examples: ['Campus servers + AWS/Azure burst', 'Azure Arc', 'AWS Outposts'],
  }),
  Community: Object.freeze({
    id: 'Community',
    name: 'Community Cloud',
    tagline: 'Shared by several organisations with the same needs, policies or compliance rules.',
    description:
      'Several organisations with common requirements share one cloud. For example, a group of colleges can share an examination or student-services platform, splitting the cost and the governance.',
    ownership: 'Shared by the member organisations (or a third party on their behalf), under a common governance agreement.',
    costImplications: 'Shared among members, so the cost per organisation is lower than a private cloud. Needs a governance agreement and fair cost sharing.',
    security: 'Shared controls among trusted members. More isolated than public, less dedicated than private.',
    scalability: 'Medium. Limited to the capacity the community buys together; members share the same pool.',
    bestFor: 'Groups of colleges, universities or startups with the same workload or compliance framework.',
    benefits: ['Lower cost per organisation than private', 'Common standards and compliance across members', 'Shared operations team', 'Built for a known group of users'],
    limitations: ['Shared hardware with other organisations', 'Needs governance and cost-sharing agreements', 'Less elastic than public cloud', 'Slower decisions across members'],
    useCases: ['University or college consortium running a shared examination portal', 'Group of ABES incubation startups sharing a compliant platform', 'Government department community cloud'],
    examples: ['Education consortium cloud', 'Government community clouds', 'Shared research cloud'],
  }),
});

/**
 * Every rule: when it matches the inputs, its points are added to each model's score.
 */
const DEPLOYMENT_RULES = Object.freeze([
  // Security requirement
  { id: 'security-high', input: 'security', when: 'Security requirement is high', match: (i) => i.security === 'high', effects: { Private: 22, Hybrid: 12, Community: 6, Public: -12 } },
  { id: 'security-medium', input: 'security', when: 'Security requirement is medium', match: (i) => i.security === 'medium', effects: { Hybrid: 4 } },

  // Budget
  { id: 'budget-low', input: 'budget', when: 'Budget is low', match: (i) => i.budget === 'low', effects: { Public: 20, Community: 10, Hybrid: -4, Private: -12 } },
  { id: 'budget-high', input: 'budget', when: 'Budget is high', match: (i) => i.budget === 'high', effects: { Private: 6 } },

  // Data sensitivity
  { id: 'data-sensitivity-high', input: 'dataSensitivity', when: 'Data sensitivity is high', match: (i) => i.dataSensitivity === 'high', effects: { Private: 22, Hybrid: 12, Community: 6, Public: -18 } },
  { id: 'data-sensitivity-medium', input: 'dataSensitivity', when: 'Data sensitivity is medium', match: (i) => i.dataSensitivity === 'medium', effects: { Hybrid: 4, Private: 4 } },

  // Desired infrastructure control
  { id: 'infra-control-high', input: 'infraControl', when: 'Desired infrastructure control is high', match: (i) => i.infraControl === 'high', effects: { Private: 20, Hybrid: 8, Public: -8 } },
  { id: 'infra-control-medium', input: 'infraControl', when: 'Desired infrastructure control is medium', match: (i) => i.infraControl === 'medium', effects: { Hybrid: 4 } },

  // Scalability
  { id: 'scalability-high', input: 'scalability', when: 'Scalability requirement is high', match: (i) => i.scalability === 'high', effects: { Public: 12, Hybrid: 10, Community: 4, Private: -6 } },
  { id: 'scalability-medium', input: 'scalability', when: 'Scalability requirement is medium', match: (i) => i.scalability === 'medium', effects: { Hybrid: 2 } },

  // Compliance
  { id: 'compliance-strict', input: 'compliance', when: 'Compliance requirement is strict', match: (i) => i.compliance === 'strict', effects: { Private: 18, Community: 12, Hybrid: 8, Public: -14 } },
  { id: 'compliance-standard', input: 'compliance', when: 'Compliance requirement is standard', match: (i) => i.compliance === 'standard', effects: { Hybrid: 4 } },

  // Organisational requirement
  { id: 'org-shared-similar-orgs', input: 'orgRequirement', when: 'The cloud is shared with similar organisations (for example a group of colleges)', match: (i) => i.orgRequirement === 'shared-similar-orgs', effects: { Community: 30 } },
  { id: 'org-campus-only', input: 'orgRequirement', when: 'The system must run on campus premises', match: (i) => i.orgRequirement === 'campus-only', effects: { Private: 15, Hybrid: 8 } },
  { id: 'org-public-reach', input: 'orgRequirement', when: 'The system needs global public reach', match: (i) => i.orgRequirement === 'public-reach', effects: { Public: 12, Hybrid: 4 } },

  // Data on campus flag from the workload form
  { id: 'data-on-campus', input: 'dataOnCampus', when: 'Data must stay on campus', match: (i) => i.dataOnCampus === true, effects: { Private: 30, Hybrid: 22, Community: 6, Public: -45 } },
]);

function recommendDeploymentModel(input) {
  const scores = { Public: 0, Private: 0, Hybrid: 0, Community: 0 };
  const applied = [];

  for (const rule of DEPLOYMENT_RULES) {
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
    .map((rule) => `${rule.when} (+${rule.effects[recommended]} points for ${recommended} cloud).`);

  if (input.dataOnCampus) {
    reasons.unshift('Data must stay on campus: this rules out the public cloud and favours private or hybrid deployment.');
  }

  if (reasons.length === 0) {
    reasons.push(`No rule gives a strong preference, so the balanced default ${recommended} deployment is chosen by the tie-break order.`);
  }

  return {
    recommended,
    recommendedName: DEPLOYMENT_MODELS[recommended].name,
    scores,
    ranking,
    runnerUp,
    margin: scores[recommended] - scores[runnerUp],
    reasons,
    appliedRules: applied.map((rule) => ({
      ...rule,
      effectOnWinner: rule.effects[recommended] || 0,
    })),
    tieBreakOrder: TIE_BREAK_ORDER,
    inputs: input,
    details: DEPLOYMENT_MODELS[recommended],
    comparison: MODEL_ORDER.map((model) => ({
      ...DEPLOYMENT_MODELS[model],
      score: scores[model],
      recommended: model === recommended,
    })),
  };
}

module.exports = {
  DEPLOYMENT_MODELS,
  DEPLOYMENT_RULES,
  DEPLOYMENT_INPUTS,
  TIE_BREAK_ORDER,
  recommendDeploymentModel,
};
