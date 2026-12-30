'use strict';

/**
 * CloudWise - official system parameters and ABES Cloud rate card.
 *
 * Source: "Cloud Hackathon 2026 - Problem 2 CloudWise", page 1.
 * The problem statement fixes these values for every student ("Every student
 * builds with these same values"). There are no roll-number variants in the
 * official PDF. Change a parameter in this one file if the organisers announce
 * a change, and every engine, API response and UI screen follows.
 */

const RATE_CARD_VERSION = 'ABES-Cloud-2026';

const SYSTEM_PARAMETERS = Object.freeze({
  targetUtilisation: 0.7, // 70% per instance
  minInstances: 1, // 1 instance at every hour
  scaleUpDelayHours: 1, // a new instance serves traffic only from the next hour
  hoursPerDay: 24,
  daysPerMonth: 30, // monthly comparison uses a 30-day month
  hoursPerMonth: 720,
  onPremiseTermMonths: 36,
});

const RATE_CARD = Object.freeze({
  provider: 'ABES Cloud',
  fictional: true,
  version: RATE_CARD_VERSION,
  currency: 'INR',
  currencySymbol: '\u20B9',
  compute: Object.freeze({
    iaas: Object.freeze([
      Object.freeze({
        id: 'iaas-small',
        label: 'IaaS VM Small',
        specs: '2 vCPU, 4 GB',
        hourlyRate: 4,
        capacityRps: 100,
      }),
      Object.freeze({
        id: 'iaas-medium',
        label: 'IaaS VM Medium',
        specs: '4 vCPU, 8 GB',
        hourlyRate: 8,
        capacityRps: 200,
      }),
      Object.freeze({
        id: 'iaas-large',
        label: 'IaaS VM Large',
        specs: '8 vCPU, 16 GB',
        hourlyRate: 16,
        capacityRps: 400,
      }),
    ]),
    reservedIaas: Object.freeze({
      discount: 0.4, // 40% off
      chargedHoursPerMonth: 720, // charged for all 720 hours of the month
      note: '40% off, charged for all 720 hours of the month. Same capacity as on-demand.',
    }),
    paas: Object.freeze({
      id: 'paas',
      label: 'PaaS app instance',
      hourlyRate: 6,
      capacityRps: 150,
      scalesOneAtATime: true,
    }),
    saas: Object.freeze({
      id: 'saas',
      label: 'SaaS subscription',
      perUserPerMonth: 150,
      capacity: 'Unlimited',
    }),
    onPremise: Object.freeze({
      id: 'on-premise',
      label: 'On-premise server (= VM Large)',
      specs: '8 vCPU, 16 GB',
      oneTimeCost: 240000, // one-time over 36 months
      termMonths: 36,
      monthlyUpkeep: 3000, // power and upkeep each month
      capacityRps: 400,
    }),
  }),
  storagePerGBMonth: 2,
  dataTransferPerGB: 5,
});

/** Instance types that the 24-hour auto-scaling simulator can scale. */
const SCALABLE_INSTANCE_TYPES = Object.freeze([
  Object.freeze({
    id: 'iaas-small',
    label: 'IaaS VM Small (2 vCPU, 4 GB)',
    shortLabel: 'IaaS Small',
    hourlyRate: 4,
    capacityRps: 100,
    maxStepPerHour: null, // no extra step limit beyond the user policy
  }),
  Object.freeze({
    id: 'iaas-medium',
    label: 'IaaS VM Medium (4 vCPU, 8 GB)',
    shortLabel: 'IaaS Medium',
    hourlyRate: 8,
    capacityRps: 200,
    maxStepPerHour: null,
  }),
  Object.freeze({
    id: 'iaas-large',
    label: 'IaaS VM Large (8 vCPU, 16 GB)',
    shortLabel: 'IaaS Large',
    hourlyRate: 16,
    capacityRps: 400,
    maxStepPerHour: null,
  }),
  Object.freeze({
    id: 'paas',
    label: 'PaaS app instance (150 req/s)',
    shortLabel: 'PaaS instance',
    hourlyRate: 6,
    capacityRps: 150,
    maxStepPerHour: 1, // rate card: "scales one instance at a time"
  }),
]);

const SIMULATION_DEFAULTS = Object.freeze({
  instanceType: 'iaas-small',
  initialInstances: 1,
  minInstances: 1,
  maxInstances: 12,
  scaleOutStep: 0, // 0 = no extra limit (scale to the needed count)
  scaleInStep: 0, // 0 = no extra limit
  cooldownHours: 0, // 0 = can scale every hour
});

const LIMITS = Object.freeze({
  trafficHours: 24,
  maxTrafficRps: 1000000,
  maxUsers: 10000000,
  maxStorageGB: 1000000,
  maxDataOutGB: 1000000,
  minInstancesAllowed: 1,
  maxInstancesAllowed: 1000,
  maxStepPerHour: 1000,
  maxCooldownHours: 12,
  maxScenarioNameLength: 80,
  maxNotesLength: 500,
  maxReportListLimit: 100,
  maxParserTextLength: 2000,
});

module.exports = {
  RATE_CARD_VERSION,
  SYSTEM_PARAMETERS,
  RATE_CARD,
  SCALABLE_INSTANCE_TYPES,
  SIMULATION_DEFAULTS,
  LIMITS,
};
