'use strict';

const {
  RATE_CARD,
  RATE_CARD_VERSION,
  SYSTEM_PARAMETERS,
  SCALABLE_INSTANCE_TYPES,
  SIMULATION_DEFAULTS,
  LIMITS,
} = require('../config/cloudwise.config');
const { TRAFFIC_TEMPLATES } = require('../config/trafficTemplates');
const { getCommitHash } = require('../config/commit');
const { getDatabaseStatus } = require('../config/db');
const { ASSUMPTIONS } = require('../services/costEngine');
const { SERVICE_RULES, SERVICE_INPUTS, TIE_BREAK_ORDER: SERVICE_TIE_BREAK } = require('../services/serviceModelAdvisor');
const {
  DEPLOYMENT_RULES,
  DEPLOYMENT_INPUTS,
  TIE_BREAK_ORDER: DEPLOYMENT_TIE_BREAK,
} = require('../services/deploymentModelAdvisor');

/**
 * GET /health
 * Format asked for by the problem statement: { "roll_no": "...", "problem": 2, "commit": "..." }
 * plus a few safe diagnostic fields (no secrets).
 */
function health(req, res) {
  res.status(200).json({
    roll_no: process.env.ROLL_NO || 'ROLL_NO_NOT_SET',
    problem: 2,
    commit: getCommitHash(),
    status: 'ok',
    service: 'cloudwise-api',
    database: getDatabaseStatus(),
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  });
}

/** GET /api/rates - official ABES Cloud rate card and system parameters. */
function getRates(req, res) {
  res.json({
    provider: RATE_CARD.provider,
    fictional: RATE_CARD.fictional,
    version: RATE_CARD_VERSION,
    currency: RATE_CARD.currency,
    currencySymbol: RATE_CARD.currencySymbol,
    rateCard: RATE_CARD,
    systemParameters: SYSTEM_PARAMETERS,
    simulationDefaults: SIMULATION_DEFAULTS,
    scalableInstanceTypes: SCALABLE_INSTANCE_TYPES,
    limits: {
      trafficHours: LIMITS.trafficHours,
      maxUsers: LIMITS.maxUsers,
      maxStorageGB: LIMITS.maxStorageGB,
      maxDataOutGB: LIMITS.maxDataOutGB,
      minInstances: LIMITS.minInstancesAllowed,
      maxInstances: LIMITS.maxInstancesAllowed,
      maxScenarioNameLength: LIMITS.maxScenarioNameLength,
    },
  });
}

/** GET /api/templates - built-in 24-hour traffic templates. */
function getTemplates(req, res) {
  res.json({ templates: TRAFFIC_TEMPLATES });
}

const SCALING_RULES = [
  'Instances needed in an hour = ceiling(requests per second / (instance capacity x 70%)), never below the minimum (1).',
  'Each simulated day starts with the configured initial instance count, validated between minInstances and maxInstances.',
  'Scale-in: when fewer instances are needed than are running, idle instances are terminated and stop serving from the same hour. A scale-in step limit or cooldown can slow this down.',
  'Scale-out: when more instances are needed than are running, new instances are launched, but they serve traffic only from the next hour (1-hour scale-up delay).',
  'PaaS app instances scale one instance at a time (rate card), so PaaS grows or shrinks by at most 1 instance per hour.',
  'Instances are never scaled below minInstances, above maxInstances, or beyond the configured step limits.',
  'SLA breach hour: fewer instances are running than needed, so traffic is served above the 70% target utilisation. Cause: "scale-up-delay" (includes step and cooldown limits) or "max-instances-cap".',
  'Fixed provisioning for the peak: run the highest instance count needed in any hour for all 24 hours.',
  'Over-provisioning waste % = (fixed instance-hours - needed instance-hours) / fixed instance-hours x 100.',
  'Money saved by scaling = fixed-plan cost for 24 hours - auto-scaled cost for 24 hours. It can be negative if scaling leaves paid instances unused.',
  'Deterministic: there are no random numbers and no clock input, so identical inputs always give identical results.',
];

const RATING_RULES = [
  'On-demand IaaS: for each hour, instances = ceiling(rps / (VM capacity x 0.70)). Monthly compute = sum of hourly instances over 30 days x hourly rate. The cheapest of the Small, Medium and Large VMs becomes the headline option; all three sizes are returned in iaasSizes.',
  'Reserved IaaS: reserve enough instances for the peak hour. Compute = reserved instances x 720 hours x hourly rate x (1 - 40%).',
  'PaaS: for each hour, instances = ceiling(rps / (150 x 0.70)). Monthly compute = sum of hourly instances over 30 days x Rs 6.',
  'SaaS: monthly subscription = users x Rs 150 (unlimited request capacity).',
  'On-premise: servers = ceiling(peak rps / (400 x 0.70)). Monthly cost = servers x (Rs 2,40,000 / 36 + Rs 3,000 for power and upkeep). No cloud storage or transfer charge (local disks and campus LAN).',
  'Storage: storageGB x Rs 2 per GB-month, charged on every ABES Cloud option (on-demand IaaS, reserved IaaS, PaaS, SaaS).',
  'Data transfer out: dataOutGB x Rs 5 per GB, charged on every ABES Cloud option.',
  'Requirements: OS-level control needed marks PaaS and SaaS as not suitable. Data must stay on campus marks every public cloud option as not suitable. On-premise is always suitable.',
  'Cheapest suitable option = lowest monthly total among suitable options only. The cheapest overall option is shown separately and is never presented as suitable when it fails a requirement.',
  'Mixed plan (bonus): try every reserved count k from 0 to the peak, for every VM size. Cost = k x 720 x hourly rate x 0.6 + (on-demand hours above k) x hourly rate. Keep the cheapest split.',
  'Break-even (bonus): the smallest month m where on-premise cumulative cost (servers x Rs 2,40,000 + servers x Rs 3,000 x m) is less than or equal to the cheapest suitable cloud option cumulative cost (monthly x m). If the cloud monthly cost is not above the on-premise monthly upkeep, on-premise never breaks even.',
];

/** GET /api/advisor/rules - every rule used by the advisors and engines ("How we decide" page). */
function getAdvisorRules(req, res) {
  const serializeRule = (rule) => ({ id: rule.id, input: rule.input, when: rule.when, effects: rule.effects });
  res.json({
    generatedFrom: 'server/config/cloudwise.config.js, server/services/*.js',
    rateCardVersion: RATE_CARD_VERSION,
    serviceModel: {
      summary:
        'Weighted scoring. Every matching rule adds points to IaaS, PaaS and SaaS. The model with the highest total wins. A tie is broken in this fixed order: PaaS, then IaaS, then SaaS.',
      tieBreakOrder: SERVICE_TIE_BREAK,
      inputs: SERVICE_INPUTS,
      rules: SERVICE_RULES.map(serializeRule),
    },
    deploymentModel: {
      summary:
        'Weighted scoring. Every matching rule adds points to Public, Private, Hybrid and Community cloud. The deployment with the highest total wins. A tie is broken in this fixed order: Hybrid, then Public, then Private, then Community.',
      tieBreakOrder: DEPLOYMENT_TIE_BREAK,
      inputs: DEPLOYMENT_INPUTS,
      rules: DEPLOYMENT_RULES.map(serializeRule),
    },
    costEngine: {
      formula: 'instances needed in an hour = ceiling(requests per second / (instance capacity x target utilisation)), never below the minimum',
      systemParameters: {
        targetUtilisation: SYSTEM_PARAMETERS.targetUtilisation,
        minInstances: SYSTEM_PARAMETERS.minInstances,
        scaleUpDelayHours: SYSTEM_PARAMETERS.scaleUpDelayHours,
        daysPerMonth: SYSTEM_PARAMETERS.daysPerMonth,
        hoursPerMonth: SYSTEM_PARAMETERS.hoursPerMonth,
        onPremiseTermMonths: SYSTEM_PARAMETERS.onPremiseTermMonths,
      },
      ratingRules: RATING_RULES,
      assumptions: [...ASSUMPTIONS],
    },
    scalingEngine: {
      formula: 'instances needed in an hour = ceiling(requests per second / (instance capacity x 0.70)), never below the minimum, capped at maxInstances',
      rules: SCALING_RULES,
      definitions: {
        slaBreachHour: 'An hour where fewer instances are running than are needed, so traffic is served above the 70% target utilisation.',
        overProvisioningWastePct: '(fixed instance-hours - needed instance-hours) / fixed instance-hours x 100.',
        moneySavedByScaling: 'Cost of fixed provisioning for the peak (24 h) minus the cost of the auto-scaled run (24 h).',
        scaleUpDelay: 'A new instance serves traffic only from the next hour.',
        scaleIn: 'Idle instances are terminated and stop serving from the same hour.',
      },
      scaleOutStep: 'Maximum new instances per hour; 0 means no extra limit. PaaS is always limited to 1 per hour.',
      scaleInStep: 'Maximum instances removed per hour; 0 means no extra limit. PaaS is always limited to 1 per hour.',
      cooldownHours: 'Number of full hours to wait after a scaling event before the next one; 0 means scale whenever needed.',
    },
  });
}

module.exports = { health, getRates, getTemplates, getAdvisorRules };
