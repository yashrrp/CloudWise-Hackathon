'use strict';

/**
 * ABES Cloud cost engine (pure functions, no I/O).
 *
 * Official rules used here (problem statement, page 1):
 *  - Target utilisation ....... 70% per instance
 *  - Minimum instances ........ 1 at every hour
 *  - Instances needed in an hour = ceiling(rps / (capacity * 0.70)), never below 1
 *  - Rate card ................ all prices come from config/cloudwise.config.js
 *  - Monthly comparison ....... 30-day month (720 hours)
 *
 * Interpretation choices are listed in ASSUMPTIONS and repeated in the README
 * and on the "How we decide" page.
 */

const { SYSTEM_PARAMETERS: P, RATE_CARD: R } = require('../config/cloudwise.config');
const { recommendServiceModel } = require('./serviceModelAdvisor');
const { recommendDeploymentModel } = require('./deploymentModelAdvisor');

const EPSILON = 1e-9;

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round4(value) {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

/** Capacity that one instance can serve while staying at the 70% target. */
function effectiveCapacity(capacityRps, utilisation = P.targetUtilisation) {
  return Math.round(capacityRps * utilisation * 1e6) / 1e6;
}

/**
 * Official formula:
 *   instances needed = ceiling(rps / (instance capacity * target utilisation)), minimum 1.
 * The tiny EPSILON subtraction avoids floating-point surprises such as
 * 70 / 70.00000000000001 rounding up to the next integer.
 */
function instancesNeeded(rps, capacityRps, utilisation = P.targetUtilisation, minInstances = P.minInstances) {
  const perInstance = effectiveCapacity(capacityRps, utilisation);
  const required = Math.ceil(rps / perInstance - EPSILON);
  return Math.max(minInstances, required);
}

function hourlyRequirement(traffic, capacityRps) {
  return traffic.map((rps) => instancesNeeded(rps, capacityRps));
}

function assertTraffic(traffic) {
  if (!Array.isArray(traffic) || traffic.length !== P.hoursPerDay) {
    throw new Error('traffic must contain exactly 24 hourly values');
  }
}

/** Which options satisfy the workload requirements. */
function assessSuitability(optionId, workload) {
  const needsOsControl = Boolean(workload.needsOsControl);
  const dataOnCampus = Boolean(workload.dataOnCampus);
  const reasons = [];
  let suitable = true;

  if (optionId === 'iaas-ondemand' || optionId === 'iaas-reserved') {
    if (dataOnCampus) {
      suitable = false;
      reasons.push('Data must stay on campus, so public cloud IaaS does not meet the requirement.');
    } else {
      reasons.push('Public cloud IaaS fits the data-residency inputs.');
    }
    if (needsOsControl) reasons.push('Gives the OS-level control the workload needs.');
    return { suitable, reasons };
  }

  if (optionId === 'paas') {
    if (dataOnCampus) {
      suitable = false;
      reasons.push('Data must stay on campus, so public PaaS does not meet the requirement.');
    }
    if (needsOsControl) {
      suitable = false;
      reasons.push('OS-level control is needed, and PaaS hides the operating system.');
    }
    if (suitable) reasons.push('No OS-level control is needed, so a managed platform is enough.');
    return { suitable, reasons };
  }

  if (optionId === 'saas') {
    if (dataOnCampus) {
      suitable = false;
      reasons.push('Data must stay on campus, so a public SaaS subscription does not meet the requirement.');
    }
    if (needsOsControl) {
      suitable = false;
      reasons.push('OS-level control is needed, and SaaS only exposes application settings.');
    }
    if (suitable) reasons.push('No OS-level control is needed and SaaS gives unlimited request capacity.');
    return { suitable, reasons };
  }

  if (optionId === 'on-premise') {
    if (dataOnCampus) reasons.push('Keeps all data on campus, as the workload requires.');
    if (needsOsControl) reasons.push('Gives full OS-level control on your own hardware.');
    if (reasons.length === 0) reasons.push('Always valid: no cloud requirement conflicts with the inputs.');
    return { suitable: true, reasons };
  }

  return { suitable: true, reasons: [] };
}

function buildOption({ id, name, serviceModel, detail, pricing, computeRaw, storageRaw, transferRaw, breakdown, workload }) {
  const totalRaw = computeRaw + storageRaw + transferRaw;
  const suitability = assessSuitability(id, workload);
  return {
    id,
    name,
    serviceModel,
    detail,
    pricing,
    suitable: suitability.suitable,
    suitabilityReasons: suitability.reasons,
    computeMonthly: round2(computeRaw),
    storageMonthly: round2(storageRaw),
    transferMonthly: round2(transferRaw),
    totalMonthly: round2(totalRaw),
    dailyCost: round2(totalRaw / P.daysPerMonth),
    breakdown,
  };
}

/**
 * Mixed plan (bonus): reserved instances for the base load + on-demand for peaks.
 * Tries every split from 0 reserved to "all peak reserved" for each VM size and
 * keeps the cheapest mix.
 */
function findMixedPlan(traffic, storageRaw, transferRaw, onDemandTotalRaw, dataOnCampus) {
  const candidates = R.compute.iaas.map((vm) => {
    const hourlyInstances = hourlyRequirement(traffic, vm.capacityRps);
    const peakInstances = Math.max(...hourlyInstances);
    const reservedHourlyRate = vm.hourlyRate * (1 - R.compute.reservedIaas.discount);
    let best = null;

    for (let reserved = 0; reserved <= peakInstances; reserved += 1) {
      const reservedMonthly = reserved * R.compute.reservedIaas.chargedHoursPerMonth * reservedHourlyRate;
      const excessInstanceHours = sum(hourlyInstances.map((needed) => Math.max(0, needed - reserved)));
      const onDemandInstanceHours = excessInstanceHours * P.daysPerMonth;
      const onDemandMonthly = onDemandInstanceHours * vm.hourlyRate;
      const computeRaw = reservedMonthly + onDemandMonthly;
      const totalRaw = computeRaw + storageRaw + transferRaw;

      if (!best || totalRaw < best.totalRaw - EPSILON) {
        best = {
          vmSizeId: vm.id,
          vmSize: vm.label,
          specs: vm.specs,
          hourlyRate: vm.hourlyRate,
          reservedHourlyRate: round4(reservedHourlyRate),
          capacityRps: vm.capacityRps,
          peakInstances,
          reservedInstances: reserved,
          onDemandExtraAtPeak: peakInstances - reserved,
          reservedMonthly: round2(reservedMonthly),
          onDemandMonthly: round2(onDemandMonthly),
          onDemandInstanceHoursMonthly: onDemandInstanceHours,
          computeMonthly: round2(computeRaw),
          computeRaw,
          totalRaw,
        };
      }
    }
    return best;
  });

  const winner = candidates.reduce((best, candidate) => (candidate.totalRaw < best.totalRaw - EPSILON ? candidate : best));
  const saving = onDemandTotalRaw - winner.totalRaw;

  return {
    suitable: !dataOnCampus,
    suitabilityReasons: dataOnCampus
      ? ['Uses public cloud IaaS, so it does not meet the on-campus data requirement.']
      : ['Uses public cloud IaaS (reserved base + on-demand peaks); fits the data-residency inputs.'],
    vmSizeId: winner.vmSizeId,
    vmSize: winner.vmSize,
    specs: winner.specs,
    hourlyRate: winner.hourlyRate,
    reservedHourlyRate: winner.reservedHourlyRate,
    capacityRps: winner.capacityRps,
    peakInstances: winner.peakInstances,
    reservedInstances: winner.reservedInstances,
    onDemandExtraAtPeak: winner.onDemandExtraAtPeak,
    reservedMonthly: winner.reservedMonthly,
    onDemandMonthly: winner.onDemandMonthly,
    onDemandInstanceHoursMonthly: winner.onDemandInstanceHoursMonthly,
    computeMonthly: winner.computeMonthly,
    storageMonthly: round2(storageRaw),
    transferMonthly: round2(transferRaw),
    totalMonthly: round2(winner.totalRaw),
    dailyCost: round2(winner.totalRaw / P.daysPerMonth),
    savingVsOnDemandMonthly: round2(saving),
    savingVsOnDemandPct: onDemandTotalRaw > 0 ? round2((saving / onDemandTotalRaw) * 100) : 0,
    explanation:
      `Reserve ${winner.reservedInstances} x ${winner.vmSize} for the base load (billed for all 720 hours at 40% off) ` +
      `and keep the remaining ${winner.onDemandExtraAtPeak} instance(s) of the peak on-demand. ` +
      'This is the cheapest split found by trying every reserved count from 0 up to the peak.',
  };
}

/**
 * Break-even (bonus): month in which on-premise becomes cheaper than the
 * cheapest suitable cloud option of the four official cloud plans.
 */
function computeBreakEven(options, onPremiseOption) {
  const cloudIds = ['iaas-ondemand', 'iaas-reserved', 'paas', 'saas'];
  const cloudOptions = options.filter((option) => cloudIds.includes(option.id));
  const suitableCloud = cloudOptions.filter((option) => option.suitable);
  const pool = suitableCloud.length > 0 ? suitableCloud : cloudOptions;
  const cloudRef = pool.reduce((best, option) => (option.totalMonthly < best.totalMonthly ? option : best));

  const servers = onPremiseOption.breakdown.serversNeeded;
  const oneTimeTotal = servers * R.compute.onPremise.oneTimeCost;
  const upkeepMonthly = servers * R.compute.onPremise.monthlyUpkeep;
  const cloudMonthly = cloudRef.totalMonthly;

  let breakEvenMonth = null;
  if (cloudMonthly > upkeepMonthly) {
    breakEvenMonth = Math.max(1, Math.ceil(oneTimeTotal / (cloudMonthly - upkeepMonthly) - EPSILON));
  }

  const horizonMonths = Math.min(120, Math.max(P.onPremiseTermMonths, breakEvenMonth || P.onPremiseTermMonths));
  const series = [{ month: 0, onPremiseCumulative: round2(oneTimeTotal), cloudCumulative: 0 }];
  for (let month = 1; month <= horizonMonths; month += 1) {
    series.push({
      month,
      onPremiseCumulative: round2(oneTimeTotal + upkeepMonthly * month),
      cloudCumulative: round2(cloudMonthly * month),
    });
  }

  let note;
  if (breakEvenMonth === null) {
    note = `On-premise never becomes cheaper: its monthly power and upkeep alone is not lower than ${cloudRef.name}.`;
  } else if (breakEvenMonth <= P.onPremiseTermMonths) {
    note = `On-premise becomes cheaper than ${cloudRef.name} from month ${breakEvenMonth}, inside the 36-month term.`;
  } else {
    note = `On-premise becomes cheaper than ${cloudRef.name} from month ${breakEvenMonth}, which is beyond the 36-month term.`;
  }

  return {
    cloudOptionId: cloudRef.id,
    cloudOptionName: cloudRef.name,
    cloudMonthly: round2(cloudMonthly),
    onPremiseServers: servers,
    onPremiseOneTimeTotal: round2(oneTimeTotal),
    onPremiseUpkeepMonthly: round2(upkeepMonthly),
    onPremiseMonthly: round2(onPremiseOption.totalMonthly),
    breakEvenMonth,
    withinTerm: breakEvenMonth !== null && breakEvenMonth <= P.onPremiseTermMonths,
    horizonMonths,
    note,
    series,
  };
}

const ASSUMPTIONS = Object.freeze([
  'A 30-day month with the same 24-hour traffic curve repeated every day.',
  'Instances needed in an hour = ceiling(requests per second / (instance capacity x 0.70)), never below 1.',
  'On-demand IaaS bills only the instances needed each hour. The cheapest of Small, Medium and Large becomes the headline on-demand IaaS option; all three sizes are listed in iaasSizes.',
  'Reserved IaaS reserves enough instances for the peak hour and is billed for all 720 hours of the month at 40% off.',
  'PaaS bills the instances needed each hour at Rs 6 per hour (150 req/s each; 70% target = 105 req/s per instance).',
  'SaaS costs Rs 150 per user per month with unlimited request capacity, so no instance count is needed.',
  'On-premise needs enough servers for the peak hour (400 req/s each; 70% target = 280 req/s per server). Each server costs Rs 2,40,000 over 36 months plus Rs 3,000 per month for power and upkeep.',
  'Storage (Rs 2 per GB-month) and data transfer out (Rs 5 per GB) are charged on every ABES Cloud option: on-demand IaaS, reserved IaaS, PaaS and SaaS.',
  'On-premise storage and data transfer are local (campus server room and LAN), so no ABES Cloud storage or transfer charge applies. This favours on-premise and is stated openly.',
  'Mixed plan: reserved instances cover a base load for all 720 hours at 40% off; on-demand instances cover the hourly excess. Every reserved count from 0 to the peak is tried and the cheapest split is kept.',
  'Break-even compares on-premise with the cheapest suitable cloud option of the four official cloud plans. Months beyond 36 are shown for information only.',
  'All costs are simulated from the fictional ABES Cloud rate card. Nothing is really charged.',
]);

/**
 * Derive one service model and one deployment model from the workload inputs,
 * using the exact weighted-rule advisors so every rule appears on "How we decide".
 */
function recommendFromWorkload(workload) {
  const traffic = workload.traffic;
  const peakRps = Math.max(...traffic);
  const avgRps = sum(traffic) / traffic.length;
  const spiky = avgRps > 0 ? peakRps / avgRps >= 1.8 : peakRps > 0;
  const needsOsControl = Boolean(workload.needsOsControl);
  const dataOnCampus = Boolean(workload.dataOnCampus);

  let serviceInputs;
  if (needsOsControl) {
    serviceInputs = {
      appType: 'custom-legacy',
      control: 'high',
      expertise: 'high',
      budget: 'medium',
      maintenance: 'customer',
      scalability: spiky ? 'high' : 'medium',
      customization: 'high',
      infraPreference: 'servers',
      needsOsControl: true,
    };
  } else if (workload.users > 0 && workload.users <= 30 && peakRps <= 50) {
    serviceInputs = {
      appType: 'internal-tool',
      control: 'low',
      expertise: 'low',
      budget: 'low',
      maintenance: 'provider',
      scalability: 'low',
      customization: 'low',
      infraPreference: 'ready-app',
      needsOsControl: false,
    };
  } else {
    serviceInputs = {
      appType: 'web-app',
      control: 'medium',
      expertise: 'medium',
      budget: 'low',
      maintenance: 'shared',
      scalability: spiky ? 'high' : 'medium',
      customization: 'medium',
      infraPreference: 'code',
      needsOsControl: false,
    };
  }

  let deploymentInputs;
  if (dataOnCampus && spiky && !needsOsControl) {
    deploymentInputs = {
      security: 'medium',
      budget: 'medium',
      dataSensitivity: 'medium',
      infraControl: 'medium',
      scalability: 'high',
      compliance: 'standard',
      orgRequirement: 'single-org',
      dataOnCampus: true,
    };
  } else if (dataOnCampus) {
    deploymentInputs = {
      security: 'high',
      budget: 'high',
      dataSensitivity: 'high',
      infraControl: 'high',
      scalability: 'low',
      compliance: 'strict',
      orgRequirement: 'campus-only',
      dataOnCampus: true,
    };
  } else {
    deploymentInputs = {
      security: 'low',
      budget: 'low',
      dataSensitivity: 'low',
      infraControl: 'low',
      scalability: spiky ? 'high' : 'medium',
      compliance: 'none',
      orgRequirement: 'public-reach',
      dataOnCampus: false,
    };
  }

  const service = recommendServiceModel(serviceInputs);
  const deployment = recommendDeploymentModel(deploymentInputs);

  return {
    serviceModel: {
      recommended: service.recommended,
      recommendedName: service.recommendedName,
      scores: service.scores,
      reasons: service.reasons,
      supportingFacts: service.supportingFacts,
    },
    deploymentModel: {
      recommended: deployment.recommended,
      recommendedName: deployment.recommendedName,
      scores: deployment.scores,
      reasons: deployment.reasons,
    },
    derivedFrom: {
      users: workload.users,
      peakRps: round2(peakRps),
      avgRps: round2(avgRps),
      spiky,
      needsOsControl,
      dataOnCampus,
    },
  };
}

/**
 * Full monthly cost comparison for one workload.
 * @param {{users:number, traffic:number[], trafficTemplate?:string, storageGB:number, dataOutGB:number, needsOsControl:boolean, dataOnCampus:boolean}} workload
 */
function estimateCost(workload) {
  const traffic = workload.traffic;
  assertTraffic(traffic);

  const storageRaw = workload.storageGB * R.storagePerGBMonth;
  const transferRaw = workload.dataOutGB * R.dataTransferPerGB;

  // ---- IaaS sizes -------------------------------------------------------
  const iaasSizes = R.compute.iaas.map((vm) => {
    const hourlyInstances = hourlyRequirement(traffic, vm.capacityRps);
    const peakInstances = Math.max(...hourlyInstances);
    const dailyInstanceHours = sum(hourlyInstances);
    const monthlyInstanceHours = dailyInstanceHours * P.daysPerMonth;
    const onDemandCompute = monthlyInstanceHours * vm.hourlyRate;
    const reservedCompute =
      peakInstances * R.compute.reservedIaas.chargedHoursPerMonth * vm.hourlyRate * (1 - R.compute.reservedIaas.discount);

    return {
      id: vm.id,
      label: vm.label,
      specs: vm.specs,
      hourlyRate: vm.hourlyRate,
      capacityRps: vm.capacityRps,
      effectiveCapacityRps: effectiveCapacity(vm.capacityRps),
      hourlyInstances,
      peakInstances,
      dailyInstanceHours,
      monthlyInstanceHours,
      onDemand: {
        computeRaw: onDemandCompute,
        computeMonthly: round2(onDemandCompute),
        totalRaw: onDemandCompute + storageRaw + transferRaw,
        totalMonthly: round2(onDemandCompute + storageRaw + transferRaw),
      },
      reserved: {
        reservedInstances: peakInstances,
        billedHoursPerMonth: R.compute.reservedIaas.chargedHoursPerMonth,
        discountPct: round2(R.compute.reservedIaas.discount * 100),
        computeRaw: reservedCompute,
        computeMonthly: round2(reservedCompute),
        totalRaw: reservedCompute + storageRaw + transferRaw,
        totalMonthly: round2(reservedCompute + storageRaw + transferRaw),
      },
    };
  });

  const bestOnDemand = iaasSizes.reduce((best, size) => (size.onDemand.totalMonthly < best.onDemand.totalMonthly ? size : best));
  const bestReserved = iaasSizes.reduce((best, size) => (size.reserved.totalMonthly < best.reserved.totalMonthly ? size : best));

  // ---- PaaS -------------------------------------------------------------
  const paasHourly = hourlyRequirement(traffic, R.compute.paas.capacityRps);
  const paasDailyHours = sum(paasHourly);
  const paasMonthlyHours = paasDailyHours * P.daysPerMonth;
  const paasCompute = paasMonthlyHours * R.compute.paas.hourlyRate;

  // ---- SaaS -------------------------------------------------------------
  const saasCompute = workload.users * R.compute.saas.perUserPerMonth;

  // ---- On-premise -------------------------------------------------------
  const peakRps = Math.max(...traffic);
  const onPremiseServers = instancesNeeded(peakRps, R.compute.onPremise.capacityRps);
  const onPremiseHardwareMonthly = R.compute.onPremise.oneTimeCost / R.compute.onPremise.termMonths;
  const onPremiseMonthlyPerServer = onPremiseHardwareMonthly + R.compute.onPremise.monthlyUpkeep;
  const onPremiseCompute = onPremiseServers * onPremiseMonthlyPerServer;

  // ---- Options in the order used by the problem statement ---------------
  const options = [
    buildOption({
      id: 'iaas-ondemand',
      name: 'On-demand IaaS',
      serviceModel: 'IaaS',
      detail: `${bestOnDemand.label} (${bestOnDemand.specs}) - cheapest IaaS size for this workload`,
      pricing: `Rs ${bestOnDemand.hourlyRate}/hour per instance, billed only for the instances needed each hour`,
      computeRaw: bestOnDemand.onDemand.computeRaw,
      storageRaw,
      transferRaw,
      workload,
      breakdown: {
        vmSizeId: bestOnDemand.id,
        vmSize: bestOnDemand.label,
        specs: bestOnDemand.specs,
        hourlyRate: bestOnDemand.hourlyRate,
        capacityRps: bestOnDemand.capacityRps,
        effectiveCapacityRps: bestOnDemand.effectiveCapacityRps,
        peakInstances: bestOnDemand.peakInstances,
        dailyInstanceHours: bestOnDemand.dailyInstanceHours,
        monthlyInstanceHours: bestOnDemand.monthlyInstanceHours,
        hourlyInstances: bestOnDemand.hourlyInstances,
      },
    }),
    buildOption({
      id: 'iaas-reserved',
      name: 'Reserved IaaS',
      serviceModel: 'IaaS',
      detail: `${bestReserved.label} (${bestReserved.specs}) - reserved for the peak, 40% off, all 720 hours billed`,
      pricing: `Rs ${round2(bestReserved.hourlyRate * 0.6)}/hour per reserved instance (40% off), billed for all 720 hours`,
      computeRaw: bestReserved.reserved.computeRaw,
      storageRaw,
      transferRaw,
      workload,
      breakdown: {
        vmSizeId: bestReserved.id,
        vmSize: bestReserved.label,
        specs: bestReserved.specs,
        hourlyRate: bestReserved.hourlyRate,
        effectiveHourlyRate: round2(bestReserved.hourlyRate * (1 - R.compute.reservedIaas.discount)),
        capacityRps: bestReserved.capacityRps,
        reservedInstances: bestReserved.reserved.reservedInstances,
        billedHoursPerMonth: R.compute.reservedIaas.chargedHoursPerMonth,
        discountPct: round2(R.compute.reservedIaas.discount * 100),
        hourlyInstancesNeeded: bestReserved.hourlyInstances,
      },
    }),
    buildOption({
      id: 'paas',
      name: 'PaaS',
      serviceModel: 'PaaS',
      detail: 'PaaS app instance - 150 req/s each, scales one instance at a time',
      pricing: 'Rs 6/hour per app instance',
      computeRaw: paasCompute,
      storageRaw,
      transferRaw,
      workload,
      breakdown: {
        hourlyRate: R.compute.paas.hourlyRate,
        capacityRps: R.compute.paas.capacityRps,
        effectiveCapacityRps: effectiveCapacity(R.compute.paas.capacityRps),
        peakInstances: Math.max(...paasHourly),
        dailyInstanceHours: paasDailyHours,
        monthlyInstanceHours: paasMonthlyHours,
        hourlyInstances: paasHourly,
        scaling: 'One instance at a time',
      },
    }),
    buildOption({
      id: 'saas',
      name: 'SaaS',
      serviceModel: 'SaaS',
      detail: 'SaaS subscription - unlimited request capacity, priced per user',
      pricing: 'Rs 150 per user per month',
      computeRaw: saasCompute,
      storageRaw,
      transferRaw,
      workload,
      breakdown: {
        perUserPerMonth: R.compute.saas.perUserPerMonth,
        users: workload.users,
        subscriptionMonthly: round2(saasCompute),
        capacity: 'Unlimited',
      },
    }),
    buildOption({
      id: 'on-premise',
      name: 'On-premise',
      serviceModel: 'On-premise (private)',
      detail: 'Own server in the campus server room - 400 req/s each, no cloud storage or transfer fee',
      pricing: 'Rs 2,40,000 one-time over 36 months + Rs 3,000/month power and upkeep per server',
      computeRaw: onPremiseCompute,
      storageRaw: 0,
      transferRaw: 0,
      workload,
      breakdown: {
        serversNeeded: onPremiseServers,
        peakRps,
        capacityRps: R.compute.onPremise.capacityRps,
        effectiveCapacityRps: effectiveCapacity(R.compute.onPremise.capacityRps),
        oneTimeCostPerServer: R.compute.onPremise.oneTimeCost,
        totalOneTimeCost: round2(onPremiseServers * R.compute.onPremise.oneTimeCost),
        termMonths: R.compute.onPremise.termMonths,
        amortisedHardwareMonthlyPerServer: round2(onPremiseHardwareMonthly),
        upkeepMonthlyPerServer: R.compute.onPremise.monthlyUpkeep,
        monthlyUpkeepTotal: round2(onPremiseServers * R.compute.onPremise.monthlyUpkeep),
        note: 'Storage and data transfer stay local on campus, so no ABES Cloud storage/transfer charge applies.',
      },
    }),
  ];

  // ---- Cheapest picks ---------------------------------------------------
  const cheapestOf = (list) => list.reduce((best, option) => (option.totalMonthly < best.totalMonthly ? option : best));
  const pick = (option) => ({
    id: option.id,
    name: option.name,
    serviceModel: option.serviceModel,
    detail: option.detail,
    totalMonthly: option.totalMonthly,
    dailyCost: option.dailyCost,
    suitable: option.suitable,
  });

  const cheapestOverall = cheapestOf(options);
  const suitableOptions = options.filter((option) => option.suitable);
  const cheapestSuitable = suitableOptions.length > 0 ? cheapestOf(suitableOptions) : null;
  const mostExpensive = options.reduce((worst, option) => (option.totalMonthly > worst.totalMonthly ? option : worst));

  // ---- Bonus features ---------------------------------------------------
  const onDemandOption = options.find((option) => option.id === 'iaas-ondemand');
  const onPremiseOption = options.find((option) => option.id === 'on-premise');
  const mixedPlan = findMixedPlan(traffic, storageRaw, transferRaw, onDemandOption.totalMonthly, Boolean(workload.dataOnCampus));
  const breakEven = computeBreakEven(options, onPremiseOption);
  const recommendation = recommendFromWorkload(workload);

  return {
    currency: R.currency,
    currencySymbol: R.currencySymbol,
    rateCardProvider: R.provider,
    rateCardVersion: R.version,
    workload: {
      users: workload.users,
      traffic: [...traffic],
      template: workload.template,
      storageGB: workload.storageGB,
      dataOutGB: workload.dataOutGB,
      needsOsControl: Boolean(workload.needsOsControl),
      dataOnCampus: Boolean(workload.dataOnCampus),
    },
    parameters: {
      targetUtilisation: P.targetUtilisation,
      minInstances: P.minInstances,
      scaleUpDelayHours: P.scaleUpDelayHours,
      daysPerMonth: P.daysPerMonth,
      hoursPerMonth: P.hoursPerMonth,
      onPremiseTermMonths: P.onPremiseTermMonths,
    },
    requirements: {
      needsOsControl: Boolean(workload.needsOsControl),
      dataOnCampus: Boolean(workload.dataOnCampus),
      applied: [
        ...(workload.needsOsControl ? ['OS-level control is needed: PaaS and SaaS are marked not suitable.'] : []),
        ...(workload.dataOnCampus ? ['Data must stay on campus: all public cloud options are marked not suitable.'] : []),
      ],
    },
    options,
    iaasSizes: iaasSizes.map((size) => ({
      id: size.id,
      label: size.label,
      specs: size.specs,
      hourlyRate: size.hourlyRate,
      capacityRps: size.capacityRps,
      effectiveCapacityRps: size.effectiveCapacityRps,
      hourlyInstances: size.hourlyInstances,
      peakInstances: size.peakInstances,
      dailyInstanceHours: size.dailyInstanceHours,
      monthlyInstanceHours: size.monthlyInstanceHours,
      onDemandComputeMonthly: size.onDemand.computeMonthly,
      onDemandTotalMonthly: size.onDemand.totalMonthly,
      reservedInstances: size.reserved.reservedInstances,
      reservedComputeMonthly: size.reserved.computeMonthly,
      reservedTotalMonthly: size.reserved.totalMonthly,
    })),
    summary: {
      cheapestOverall: pick(cheapestOverall),
      cheapestSuitable: cheapestSuitable ? pick(cheapestSuitable) : null,
      mostExpensive: pick(mostExpensive),
      suitableOptionIds: suitableOptions.map((option) => option.id),
      note: cheapestSuitable
        ? `${cheapestSuitable.name} is the cheapest option that meets every stated requirement.`
        : 'No listed option meets every requirement.',
    },
    bonus: {
      mixedPlan,
      breakEven,
    },
    recommendation,
    assumptions: [...ASSUMPTIONS],
  };
}

module.exports = {
  EPSILON,
  round2,
  round4,
  sum,
  effectiveCapacity,
  instancesNeeded,
  hourlyRequirement,
  assessSuitability,
  recommendFromWorkload,
  estimateCost,
  ASSUMPTIONS,
};
