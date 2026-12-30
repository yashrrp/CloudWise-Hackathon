'use strict';

/**
 * 24-hour cloud auto-scaling simulator (pure, deterministic - no randomness, no Date).
 *
 * Official rules (problem statement, page 1):
 *  - Target utilisation ....... 70% per instance
 *  - Minimum instances ........ 1 at every hour (configured floor, never below 1)
 *  - Scale-up delay ........... 1 hour: a new instance serves traffic only from the next hour
 *  - Instances needed in an hour = ceiling(rps / (capacity * 0.70)), never below 1
 *  - PaaS "scales one instance at a time" (rate card), so PaaS grows/shrinks by at most 1 per hour.
 *
 * Definitions used by the simulator (also listed on the "How we decide" page):
 *  - Fixed provisioning for the peak = the highest instance count needed in any hour.
 *  - Over-provisioning waste % = (fixed instance-hours - needed instance-hours) / fixed instance-hours * 100.
 *  - Money saved by scaling = fixed-plan cost (24 h) - auto-scaled cost (24 h). It can be negative.
 *  - SLA breach hour = an hour where fewer instances are running than needed, so traffic is served
 *    above the 70% target utilisation. Cause is either the 1-hour scale-up delay (including a policy
 *    step/cooldown limit) or the configured maximum instance cap.
 */

const { SYSTEM_PARAMETERS: P, SCALABLE_INSTANCE_TYPES } = require('../config/cloudwise.config');
const { instancesNeeded, effectiveCapacity, round2, sum } = require('./costEngine');

function getInstanceType(id) {
  return SCALABLE_INSTANCE_TYPES.find((type) => type.id === id) || null;
}

/** Combine the user's step policy with a type-level limit (PaaS: one instance at a time). */
function combineStepLimit(userStep, typeLimit) {
  const limits = [];
  if (Number.isInteger(userStep) && userStep > 0) limits.push(userStep);
  if (Number.isInteger(typeLimit) && typeLimit > 0) limits.push(typeLimit);
  if (limits.length === 0) return 0; // 0 means "no extra limit"
  return Math.min(...limits);
}

function hourLabel(hour) {
  return `${String(hour % 24).padStart(2, '0')}:00`;
}

/**
 * @param {{traffic:number[], instanceType:string, initialInstances:number, minInstances:number,
 *          maxInstances:number, policy:{scaleOutStep:number, scaleInStep:number, cooldownHours:number}}} input
 */
function simulateScaling(input) {
  const traffic = input.traffic;
  if (!Array.isArray(traffic) || traffic.length !== P.hoursPerDay) {
    throw new Error('traffic must contain exactly 24 hourly values');
  }
  const type = getInstanceType(input.instanceType);
  if (!type) throw new Error('Unknown instance type: ' + input.instanceType);

  const targetUtilisation = P.targetUtilisation;
  const delay = P.scaleUpDelayHours;
  const minInstances = input.minInstances;
  const maxInstances = input.maxInstances;
  const policy = input.policy || { scaleOutStep: 0, scaleInStep: 0, cooldownHours: 0 };

  const outStepLimit = combineStepLimit(policy.scaleOutStep, type.maxStepPerHour);
  const inStepLimit = combineStepLimit(policy.scaleInStep, type.maxStepPerHour);
  const cooldownHours = policy.cooldownHours || 0;

  let online = input.initialInstances; // instances already running before hour 0
  let lastScaleHour = -Infinity;

  const timeline = [];
  const events = [];
  const slaBreachHours = [];

  let neededInstanceHours = 0;
  let autoInstanceHours = 0;
  let autoCostRaw = 0;
  let fixedInstances = 0;
  let peakRps = -Infinity;
  let peakHour = 0;

  for (let hour = 0; hour < P.hoursPerDay; hour += 1) {
    const rps = traffic[hour];
    if (rps > peakRps) {
      peakRps = rps;
      peakHour = hour;
    }

    // Official formula, floored at the minimum and capped at the configured maximum.
    const neededInstances = instancesNeeded(rps, type.capacityRps, targetUtilisation, minInstances);
    const desiredInstances = Math.min(maxInstances, neededInstances); // neededInstances is already >= min

    neededInstanceHours += neededInstances;
    fixedInstances = Math.max(fixedInstances, neededInstances);

    const cooldownPassed = hour - lastScaleHour > cooldownHours;
    let launchedThisHour = 0;
    let scaledOutNow = false;
    let scaledInNow = false;
    let scaledInCount = 0;

    // 1) Scale-in: idle instances are terminated and stop serving from this hour.
    if (desiredInstances < online && cooldownPassed) {
      let remove = online - desiredInstances;
      if (inStepLimit > 0) remove = Math.min(remove, inStepLimit);
      if (remove > 0) {
        const fromInstances = online;
        online -= remove;
        scaledInNow = true;
        scaledInCount = remove;
        lastScaleHour = hour;
        events.push({
          hour,
          hourLabel: hourLabel(hour),
          type: 'scale-in',
          fromInstances,
          toInstances: online,
          delta: -remove,
          effectiveHour: hour,
          effectiveHourLabel: hourLabel(hour),
          reason: `Only ${neededInstances} instance(s) are needed for ${rps} req/s, so ${remove} idle instance(s) are terminated for this hour.`,
        });
      }
    }

    // 2) Instances serving traffic during this hour (new scale-out instances cannot serve yet).
    const runningInstances = online;

    // 3) Scale-out: launch new instances now; they serve only from the next hour.
    if (desiredInstances > online && cooldownPassed) {
      let add = desiredInstances - online;
      if (outStepLimit > 0) add = Math.min(add, outStepLimit);
      if (add > 0) {
        const fromInstances = online;
        const effectiveHour = hour + delay;
        online += add; // join the running pool for the next hour
        launchedThisHour = add;
        scaledOutNow = true;
        lastScaleHour = hour;
        events.push({
          hour,
          hourLabel: hourLabel(hour),
          type: 'scale-out',
          fromInstances,
          toInstances: fromInstances + add,
          delta: add,
          effectiveHour,
          effectiveHourLabel: effectiveHour < P.hoursPerDay ? hourLabel(effectiveHour) : 'next day 00:00 (outside the 24-hour window)',
          reason: `${neededInstances} instance(s) are needed for ${rps} req/s, so ${add} new instance(s) are launched. They serve traffic only from the next hour (1-hour scale-up delay).`,
        });
      }
    }

    // 4) Hour metrics.
    const capacityRps = runningInstances * type.capacityRps;
    const targetServeCapacityRps = capacityRps * targetUtilisation;
    const cpuUtilisation = capacityRps > 0 ? (rps / capacityRps) * 100 : 0;
    const slaBreach = runningInstances < neededInstances;
    let breachCause = null;
    if (slaBreach) breachCause = neededInstances > maxInstances ? 'max-instances-cap' : 'scale-up-delay';
    const costRaw = runningInstances * type.hourlyRate;

    autoInstanceHours += runningInstances;
    autoCostRaw += costRaw;

    timeline.push({
      hour,
      label: hourLabel(hour),
      requestsPerSecond: rps,
      neededInstances,
      desiredInstances,
      runningInstances,
      launchedThisHour,
      onlineForNextHour: online,
      capacityRps: round2(capacityRps),
      targetServeCapacityRps: round2(targetServeCapacityRps),
      cpuUtilisationPct: round2(cpuUtilisation),
      targetUtilisationPct: round2(targetUtilisation * 100),
      slaBreach,
      breachCause,
      scaledOut: scaledOutNow,
      scaledIn: scaledInNow,
      scaledInCount,
      cost: round2(costRaw),
      fixedInstances: 0, // filled in after the peak is known
      fixedCost: 0,
    });

    if (slaBreach) {
      slaBreachHours.push({
        hour,
        hourLabel: hourLabel(hour),
        requestsPerSecond: rps,
        neededInstances,
        runningInstances,
        cpuUtilisationPct: round2(cpuUtilisation),
        cause: breachCause,
        explanation:
          breachCause === 'max-instances-cap'
            ? `${neededInstances} instance(s) are needed but maxInstances is ${maxInstances}.`
            : `${neededInstances} instance(s) are needed but only ${runningInstances} are running; new instances serve only from the next hour.`,
      });
    }
  }

  // ---- Fixed provisioning comparison ------------------------------------
  const fixedInstanceHours = fixedInstances * P.hoursPerDay;
  const fixedCostDailyRaw = fixedInstanceHours * type.hourlyRate;

  timeline.forEach((entry) => {
    entry.fixedInstances = fixedInstances;
    entry.fixedCost = round2(fixedInstances * type.hourlyRate);
  });

  const autoCostDaily = round2(autoCostRaw);
  const fixedCostDaily = round2(fixedCostDailyRaw);
  const moneySavedDaily = fixedCostDailyRaw - autoCostRaw;
  const moneySavedPct = fixedCostDailyRaw > 0 ? (moneySavedDaily / fixedCostDailyRaw) * 100 : 0;
  const overProvisioningWastePct =
    fixedInstanceHours > 0 ? ((fixedInstanceHours - neededInstanceHours) / fixedInstanceHours) * 100 : 0;

  const scaleOutEvents = events.filter((event) => event.type === 'scale-out').length;
  const scaleInEvents = events.filter((event) => event.type === 'scale-in').length;
  const runningSeries = timeline.map((entry) => entry.runningInstances);

  const findings = [
    `Peak demand is ${peakRps} req/s at ${hourLabel(peakHour)}; fixed provisioning for the peak needs ${fixedInstances} x ${type.shortLabel} instance(s) for all 24 hours (${fixedInstanceHours} instance-hours).`,
    `Auto-scaling runs ${round2(autoInstanceHours)} instance-hours instead of ${fixedInstanceHours}, avoiding ${round2(overProvisioningWastePct)}% over-provisioning waste.`,
    moneySavedDaily >= 0
      ? `Scaling saves Rs ${round2(moneySavedDaily)} per day (${round2(moneySavedPct)}% of the fixed-plan cost) in this simulated day.`
      : `Scaling costs Rs ${round2(Math.abs(moneySavedDaily))} more than the fixed plan in this simulated day, because start-up and scale-up headroom went unused.`,
    slaBreachHours.length === 0
      ? 'No SLA breach hour: no hour served traffic above the 70% target utilisation.'
      : `${slaBreachHours.length} SLA breach hour(s): ${slaBreachHours.map((entry) => entry.hourLabel).join(', ')}. New instances arrive one hour after they are requested, and the configured maximum caps the instance count.`,
  ];

  return {
    deterministic: true,
    simulated: true,
    workload: { traffic: [...traffic], template: input.template || 'custom' },
    instanceType: {
      id: type.id,
      label: type.label,
      shortLabel: type.shortLabel,
      hourlyRate: type.hourlyRate,
      capacityRps: type.capacityRps,
      effectiveCapacityRps: effectiveCapacity(type.capacityRps, targetUtilisation),
      maxStepPerHour: type.maxStepPerHour,
    },
    policy: {
      scaleOutStep: policy.scaleOutStep,
      scaleInStep: policy.scaleInStep,
      cooldownHours,
      effectiveScaleOutStepPerHour: outStepLimit === 0 ? null : outStepLimit,
      effectiveScaleInStepPerHour: inStepLimit === 0 ? null : inStepLimit,
      typeStepLimitPerHour: type.maxStepPerHour,
      note: 'Step value 0 or null means no extra limit beyond the official rules. PaaS is always limited to one instance per hour by the rate card.',
    },
    summary: {
      fixedProvisioningInstances: fixedInstances,
      peakNeededInstances: fixedInstances,
      peakRps,
      peakHour,
      peakHourLabel: hourLabel(peakHour),
      initialInstances: input.initialInstances,
      minInstances,
      maxInstances,
      targetUtilisation,
      scaleUpDelayHours: delay,
      autoInstanceHours: round2(autoInstanceHours),
      neededInstanceHours: round2(neededInstanceHours),
      fixedInstanceHours,
      totalSimulatedCost: autoCostDaily,
      fixedCostDaily,
      moneySavedDaily: round2(moneySavedDaily),
      moneySavedPct: round2(moneySavedPct),
      overProvisioningWastePct: round2(overProvisioningWastePct),
      slaBreachCount: slaBreachHours.length,
      scaleOutEventCount: scaleOutEvents,
      scaleInEventCount: scaleInEvents,
      finalInstances: online,
      peakRunningInstances: Math.max(...runningSeries),
      minRunningInstances: Math.min(...runningSeries),
      averageRunningInstances: round2(autoInstanceHours / P.hoursPerDay),
    },
    timeline,
    events,
    slaBreachHours,
    findings,
    notes: [
      'Simulated data: this run models an elastic policy; no real cloud resources were created or charged.',
      'Deterministic: the same inputs always give the same result.',
      'Target utilisation (70%) and scale-up delay (1 hour) are official system parameters set in config/cloudwise.config.js.',
      'SLA breach hour = running instances would serve traffic above the 70% target utilisation (fewer instances running than needed).',
      'Scale-in takes effect in the same hour; scale-out takes effect from the next hour. Instances are billed only for the hours they are running.',
    ],
  };
}

module.exports = { simulateScaling, getInstanceType, combineStepLimit };
