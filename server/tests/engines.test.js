'use strict';

/**
 * Unit tests for the calculation engines, advisors, simulator and parser.
 * Expected numbers are worked out by hand from the official ABES Cloud rate
 * card in the problem statement (page 1).
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { instancesNeeded, effectiveCapacity, estimateCost } = require('../services/costEngine');
const { simulateScaling } = require('../services/scalingEngine');
const { recommendServiceModel } = require('../services/serviceModelAdvisor');
const { recommendDeploymentModel } = require('../services/deploymentModelAdvisor');
const { parseWorkloadDescription } = require('../services/workloadParser');
const { RATE_CARD, SYSTEM_PARAMETERS } = require('../config/cloudwise.config');

const flat = (value) => Array.from({ length: 24 }, () => value);

function makeWorkload(overrides = {}) {
  return {
    users: 100,
    traffic: flat(70),
    template: 'custom',
    storageGB: 100,
    dataOutGB: 50,
    needsOsControl: false,
    dataOnCampus: false,
    ...overrides,
  };
}

function option(result, id) {
  return result.options.find((item) => item.id === id);
}

// ---------------------------------------------------------------------------
test('config matches the official page 1 values', () => {
  assert.equal(SYSTEM_PARAMETERS.targetUtilisation, 0.7);
  assert.equal(SYSTEM_PARAMETERS.minInstances, 1);
  assert.equal(SYSTEM_PARAMETERS.scaleUpDelayHours, 1);
  assert.deepEqual(
    RATE_CARD.compute.iaas.map((vm) => [vm.hourlyRate, vm.capacityRps]),
    [
      [4, 100],
      [8, 200],
      [16, 400],
    ]
  );
  assert.equal(RATE_CARD.compute.reservedIaas.discount, 0.4);
  assert.equal(RATE_CARD.compute.reservedIaas.chargedHoursPerMonth, 720);
  assert.equal(RATE_CARD.compute.paas.hourlyRate, 6);
  assert.equal(RATE_CARD.compute.paas.capacityRps, 150);
  assert.equal(RATE_CARD.compute.saas.perUserPerMonth, 150);
  assert.equal(RATE_CARD.compute.onPremise.oneTimeCost, 240000);
  assert.equal(RATE_CARD.compute.onPremise.termMonths, 36);
  assert.equal(RATE_CARD.compute.onPremise.monthlyUpkeep, 3000);
  assert.equal(RATE_CARD.compute.onPremise.capacityRps, 400);
  assert.equal(RATE_CARD.storagePerGBMonth, 2);
  assert.equal(RATE_CARD.dataTransferPerGB, 5);
});

// ---------------------------------------------------------------------------
test('instancesNeeded follows ceiling(rps / (capacity x 0.70)) with a floor of 1', () => {
  assert.equal(effectiveCapacity(100), 70);
  assert.equal(effectiveCapacity(150), 105);
  assert.equal(effectiveCapacity(200), 140);
  assert.equal(effectiveCapacity(400), 280);

  // Small VM (100 req/s, 70% target = 70 req/s per instance)
  assert.equal(instancesNeeded(0, 100), 1);
  assert.equal(instancesNeeded(1, 100), 1);
  assert.equal(instancesNeeded(70, 100), 1);
  assert.equal(instancesNeeded(70.01, 100), 2);
  assert.equal(instancesNeeded(140, 100), 2);
  assert.equal(instancesNeeded(141, 100), 3);
  // Medium VM (200 req/s -> 140 req/s per instance)
  assert.equal(instancesNeeded(140, 200), 1);
  assert.equal(instancesNeeded(140.01, 200), 2);
  // PaaS (150 req/s -> 105 req/s per instance)
  assert.equal(instancesNeeded(105, 150), 1);
  assert.equal(instancesNeeded(105.01, 150), 2);
  // Large / on-premise (400 req/s -> 280 req/s per instance)
  assert.equal(instancesNeeded(280, 400), 1);
  assert.equal(instancesNeeded(280.01, 400), 2);
  // Min instances floor
  assert.equal(instancesNeeded(0, 100, 0.7, 3), 3);
});

// ---------------------------------------------------------------------------
test('flat 70 req/s workload: every option matches the hand-calculated rate card', () => {
  const result = estimateCost(makeWorkload());

  assert.deepEqual(
    result.options.map((item) => item.id),
    ['iaas-ondemand', 'iaas-reserved', 'paas', 'saas', 'on-premise']
  );

  const onDemand = option(result, 'iaas-ondemand');
  assert.equal(onDemand.computeMonthly, 2880); // 24 h x 30 days x Rs 4
  assert.equal(onDemand.storageMonthly, 200); // 100 GB x Rs 2
  assert.equal(onDemand.transferMonthly, 250); // 50 GB x Rs 5
  assert.equal(onDemand.totalMonthly, 3330);
  assert.equal(onDemand.dailyCost, 111);
  assert.equal(onDemand.breakdown.peakInstances, 1);
  assert.equal(onDemand.breakdown.monthlyInstanceHours, 720);

  const reserved = option(result, 'iaas-reserved');
  assert.equal(reserved.computeMonthly, 1728); // 1 x 720 h x Rs 4 x 0.6
  assert.equal(reserved.totalMonthly, 2178);
  assert.equal(reserved.dailyCost, 72.6);

  const paas = option(result, 'paas');
  assert.equal(paas.computeMonthly, 4320); // 720 h x Rs 6
  assert.equal(paas.totalMonthly, 4770);

  const saas = option(result, 'saas');
  assert.equal(saas.computeMonthly, 15000); // 100 users x Rs 150
  assert.equal(saas.totalMonthly, 15450);

  const onPremise = option(result, 'on-premise');
  assert.equal(onPremise.breakdown.serversNeeded, 1);
  assert.equal(onPremise.storageMonthly, 0);
  assert.equal(onPremise.transferMonthly, 0);
  assert.equal(onPremise.computeMonthly, 9666.67); // 240000/36 + 3000
  assert.equal(onPremise.totalMonthly, 9666.67);

  // Cheapest suitable and overall
  assert.equal(result.summary.cheapestSuitable.id, 'iaas-reserved');
  assert.equal(result.summary.cheapestSuitable.totalMonthly, 2178);
  assert.equal(result.summary.cheapestOverall.id, 'iaas-reserved');
  assert.deepEqual(result.summary.suitableOptionIds, ['iaas-ondemand', 'iaas-reserved', 'paas', 'saas', 'on-premise']);

  // Every option: compute + storage + transfer equals total (no hidden charges)
  for (const item of result.options) {
    const sum = Math.round((item.computeMonthly + item.storageMonthly + item.transferMonthly) * 100) / 100;
    assert.equal(item.totalMonthly, sum, `${item.id}: total must equal the sum of components`);
    assert.ok(item.totalMonthly >= 0);
  }

  // Mixed plan: 1 reserved Small, no on-demand hours
  const mixed = result.bonus.mixedPlan;
  assert.equal(mixed.reservedInstances, 1);
  assert.equal(mixed.onDemandExtraAtPeak, 0);
  assert.equal(mixed.totalMonthly, 2178);
  assert.equal(mixed.savingVsOnDemandMonthly, 1152); // 3330 - 2178
  assert.equal(mixed.savingVsOnDemandPct, 34.59);

  // Break-even: cloud (Rs 2178/month) is not above on-premise upkeep (Rs 3000/month)
  assert.equal(result.bonus.breakEven.breakEvenMonth, null);
  assert.equal(result.bonus.breakEven.horizonMonths, 36);
  assert.equal(result.bonus.breakEven.series.length, 37);
  assert.ok(result.bonus.breakEven.note.includes('never becomes cheaper'));
});

// ---------------------------------------------------------------------------
test('flat 500 req/s, 1000 users: all VM sizes cost the same; reserved is cheapest; break-even at month 62', () => {
  const result = estimateCost(makeWorkload({ users: 1000, traffic: flat(500), storageGB: 0, dataOutGB: 0 }));

  // Small: ceil(500/70)=8 -> 5760 h x 4 = 23040; Medium: 4 -> 2880 h x 8 = 23040; Large: 2 -> 1440 h x 16 = 23040
  for (const size of result.iaasSizes) {
    assert.equal(size.onDemandComputeMonthly, 23040, `${size.id} on-demand compute`);
    assert.equal(size.reservedComputeMonthly, 13824, `${size.id} reserved compute`);
  }
  assert.equal(option(result, 'iaas-ondemand').totalMonthly, 23040);
  assert.equal(option(result, 'iaas-reserved').totalMonthly, 13824);
  assert.equal(option(result, 'paas').totalMonthly, 21600); // ceil(500/105)=5 -> 3600 h x 6
  assert.equal(option(result, 'saas').totalMonthly, 150000); // 1000 x 150
  assert.equal(option(result, 'on-premise').totalMonthly, 19333.33); // ceil(500/280)=2 servers

  assert.equal(result.summary.cheapestSuitable.id, 'iaas-reserved');
  assert.equal(result.summary.mostExpensive.id, 'saas');

  // Mixed plan with a flat load = all peak instances reserved (8 x 1728 = 13824)
  const mixed = result.bonus.mixedPlan;
  assert.equal(mixed.reservedInstances, 8);
  assert.equal(mixed.onDemandMonthly, 0);
  assert.equal(mixed.totalMonthly, 13824);
  assert.equal(mixed.savingVsOnDemandMonthly, 9216);
  assert.equal(mixed.savingVsOnDemandPct, 40);

  // Break-even vs reserved: 480000 + 6000m <= 13824m -> m >= 61.35 -> month 62
  const be = result.bonus.breakEven;
  assert.equal(be.cloudOptionId, 'iaas-reserved');
  assert.equal(be.cloudMonthly, 13824);
  assert.equal(be.breakEvenMonth, 62);
  assert.equal(be.withinTerm, false);
  assert.equal(be.horizonMonths, 62);
  const month61 = be.series[61];
  const month62 = be.series[62];
  assert.ok(month61.cloudCumulative < month61.onPremiseCumulative, 'month 61: cloud still cheaper');
  assert.ok(month62.onPremiseCumulative <= month62.cloudCumulative, 'month 62: on-premise is cheaper');
});

// ---------------------------------------------------------------------------
test('zero values are accepted and never produce negative costs', () => {
  const result = estimateCost(makeWorkload({ users: 0, traffic: flat(0), storageGB: 0, dataOutGB: 0 }));

  for (const item of result.options) {
    assert.ok(item.totalMonthly >= 0, `${item.id} total must be >= 0`);
    assert.ok(item.computeMonthly >= 0);
    assert.ok(item.storageMonthly >= 0);
    assert.ok(item.transferMonthly >= 0);
    if (item.breakdown.peakInstances !== undefined) {
      assert.ok(item.breakdown.peakInstances >= 1, `${item.id} needs at least 1 instance`);
    }
    if (item.breakdown.serversNeeded !== undefined) {
      assert.ok(item.breakdown.serversNeeded >= 1, 'on-premise needs at least 1 server');
    }
  }

  // Minimum 1 instance applies even with zero traffic
  assert.equal(option(result, 'iaas-ondemand').breakdown.peakInstances, 1);
  assert.equal(option(result, 'iaas-ondemand').computeMonthly, 2880);
  assert.equal(option(result, 'iaas-reserved').computeMonthly, 1728);
  assert.equal(option(result, 'paas').computeMonthly, 4320);
  assert.equal(option(result, 'saas').totalMonthly, 0);
  assert.equal(option(result, 'on-premise').breakdown.serversNeeded, 1);

  assert.equal(result.summary.cheapestOverall.id, 'saas');
  assert.equal(result.summary.cheapestSuitable.id, 'saas');
  assert.equal(result.bonus.breakEven.breakEvenMonth, null);
});

// ---------------------------------------------------------------------------
test('requirements change suitability and the cheapest suitable option', () => {
  // OS-level control: PaaS and SaaS are not suitable
  const osResult = estimateCost(makeWorkload({ needsOsControl: true }));
  assert.equal(option(osResult, 'paas').suitable, false);
  assert.equal(option(osResult, 'saas').suitable, false);
  assert.equal(option(osResult, 'iaas-ondemand').suitable, true);
  assert.equal(option(osResult, 'iaas-reserved').suitable, true);
  assert.equal(option(osResult, 'on-premise').suitable, true);
  assert.equal(osResult.summary.cheapestSuitable.id, 'iaas-reserved');
  assert.ok(osResult.requirements.applied.some((line) => line.includes('OS-level control')));
  assert.equal(osResult.recommendation.serviceModel.recommended, 'IaaS');
  assert.equal(osResult.recommendation.deploymentModel.recommended, 'Public');

  // Data must stay on campus: every public cloud option is not suitable
  const campusResult = estimateCost(makeWorkload({ dataOnCampus: true, needsOsControl: true }));
  for (const id of ['iaas-ondemand', 'iaas-reserved', 'paas', 'saas']) {
    assert.equal(option(campusResult, id).suitable, false, `${id} must be unsuitable when data stays on campus`);
  }
  assert.equal(option(campusResult, 'on-premise').suitable, true);
  assert.equal(campusResult.summary.cheapestSuitable.id, 'on-premise');
  assert.equal(campusResult.summary.cheapestOverall.id, 'iaas-reserved');
  assert.notEqual(campusResult.summary.cheapestOverall.id, campusResult.summary.cheapestSuitable.id);
  assert.equal(campusResult.bonus.mixedPlan.suitable, false);
  assert.equal(campusResult.bonus.breakEven.breakEvenMonth, null); // reference cloud monthly <= upkeep
  assert.equal(campusResult.recommendation.serviceModel.recommended, 'IaaS');
  assert.equal(campusResult.recommendation.deploymentModel.recommended, 'Private');

  // Spiky campus workload without OS lock leads to Hybrid
  const spikyCurve = Array.from({ length: 24 }, (_, hour) => (hour === 15 ? 400 : 10));
  const hybridCampus = estimateCost(makeWorkload({ users: 800, traffic: spikyCurve, dataOnCampus: true, needsOsControl: false }));
  assert.equal(hybridCampus.recommendation.deploymentModel.recommended, 'Hybrid');
  assert.equal(hybridCampus.recommendation.serviceModel.recommended, 'PaaS');
});

// ---------------------------------------------------------------------------
test('college ERP template produces the expected peak and non-negative results', () => {
  const { getTemplateCurve } = require('../config/trafficTemplates');
  const curve = getTemplateCurve('college-erp');
  assert.equal(curve.length, 24);
  const result = estimateCost(makeWorkload({ users: 800, traffic: curve, template: 'college-erp', storageGB: 100, dataOutGB: 50 }));

  // ceil(410/70) = 6 Small instances at the peak hour (15:00)
  assert.equal(option(result, 'iaas-ondemand').breakdown.vmSizeId, 'iaas-small');
  assert.equal(option(result, 'iaas-ondemand').breakdown.peakInstances, 6);
  assert.equal(option(result, 'iaas-ondemand').breakdown.monthlyInstanceHours, 73 * 30);
  assert.equal(option(result, 'iaas-ondemand').computeMonthly, 73 * 30 * 4);
  assert.equal(option(result, 'iaas-ondemand').totalMonthly, 73 * 30 * 4 + 200 + 250);
  assert.equal(option(result, 'iaas-reserved').breakdown.reservedInstances, 6);
  assert.equal(option(result, 'iaas-reserved').computeMonthly, 6 * 720 * 4 * 0.6);
  assert.equal(option(result, 'saas').computeMonthly, 800 * 150);
  assert.equal(option(result, 'on-premise').breakdown.serversNeeded, 2); // ceil(410/280) = 2

  // Mixed plan: reserving 1 Small instance for the base load is the cheapest split
  // k=1: 1728 + (73 - 24) x 30 x 4 = 7608 (+ 450 storage/transfer = 8058)
  // k=2: 3456 + 36 x 120 = 7776 (+ 450 = 8226) is more expensive.
  assert.equal(result.bonus.mixedPlan.vmSizeId, 'iaas-small');
  assert.equal(result.bonus.mixedPlan.reservedInstances, 1);
  assert.equal(result.bonus.mixedPlan.computeMonthly, 7608);
  assert.equal(result.bonus.mixedPlan.totalMonthly, 8058);
  assert.equal(result.bonus.mixedPlan.savingVsOnDemandMonthly, 8760 - 7608);
  assert.equal(result.bonus.mixedPlan.savingVsOnDemandPct, 12.51); // 1152 / 9210 x 100
});

// ---------------------------------------------------------------------------
test('estimateCost rejects a traffic curve that is not 24 hours', () => {
  assert.throws(() => estimateCost(makeWorkload({ traffic: [1, 2, 3] })), /24 hourly values/);
});

// ---------------------------------------------------------------------------
// 24-hour auto-scaling simulator
// ---------------------------------------------------------------------------
function sim(overrides = {}) {
  return simulateScaling({
    traffic: flat(100),
    template: 'custom',
    instanceType: 'iaas-small',
    initialInstances: 2,
    minInstances: 1,
    maxInstances: 10,
    policy: { scaleOutStep: 0, scaleInStep: 0, cooldownHours: 0 },
    ...overrides,
  });
}

test('simulator: flat load at the right instance count has no events, no breaches and no savings', () => {
  const result = sim();
  assert.equal(result.timeline.length, 24);
  assert.ok(result.timeline.every((entry) => entry.neededInstances === 2));
  assert.ok(result.timeline.every((entry) => entry.runningInstances === 2));
  assert.equal(result.events.length, 0);
  assert.equal(result.slaBreachHours.length, 0);
  assert.equal(result.summary.totalSimulatedCost, 192); // 2 x 24 h x Rs 4
  assert.equal(result.summary.fixedCostDaily, 192);
  assert.equal(result.summary.moneySavedDaily, 0);
  assert.equal(result.summary.overProvisioningWastePct, 0);
  assert.equal(result.summary.fixedProvisioningInstances, 2);
});

test('simulator: starting below demand causes exactly one SLA breach hour from the scale-up delay', () => {
  const result = sim({ initialInstances: 1, maxInstances: 10 });
  // Hour 0: 1 instance runs, 2 needed -> breach. 1 new instance launched, serves from hour 1.
  assert.equal(result.timeline[0].runningInstances, 1);
  assert.equal(result.timeline[0].neededInstances, 2);
  assert.equal(result.timeline[0].slaBreach, true);
  assert.equal(result.timeline[0].breachCause, 'scale-up-delay');
  assert.equal(result.timeline[0].launchedThisHour, 1);
  assert.equal(result.timeline[0].cpuUtilisationPct, 100); // 100 req/s on 100 req/s capacity
  assert.ok(result.timeline.slice(1).every((entry) => entry.runningInstances === 2 && entry.slaBreach === false));

  assert.equal(result.events.length, 1);
  assert.equal(result.events[0].type, 'scale-out');
  assert.equal(result.events[0].hour, 0);
  assert.equal(result.events[0].delta, 1);
  assert.equal(result.events[0].effectiveHour, 1);

  assert.equal(result.slaBreachHours.length, 1);
  assert.equal(result.slaBreachHours[0].hourLabel, '00:00');
  assert.equal(result.summary.totalSimulatedCost, 1 * 4 + 23 * 2 * 4); // 188
  assert.equal(result.summary.fixedCostDaily, 192);
  assert.equal(result.summary.moneySavedDaily, 4);
  assert.equal(result.summary.moneySavedPct, 2.08);
  assert.equal(result.summary.autoInstanceHours, 47);
  assert.equal(result.summary.fixedInstanceHours, 48);
  assert.equal(result.summary.overProvisioningWastePct, 0);
});

test('simulator: a one-hour spike scales out for the next hour and scales in again', () => {
  const traffic = flat(10);
  traffic[1] = 500; // 8 Small instances needed at 01:00
  const result = sim({ traffic, initialInstances: 1 });

  assert.equal(result.timeline[1].neededInstances, 8);
  assert.equal(result.timeline[1].runningInstances, 1);
  assert.equal(result.timeline[1].slaBreach, true);
  assert.equal(result.timeline[2].neededInstances, 1);
  assert.equal(result.timeline[2].runningInstances, 1); // scaled in immediately, spike is over
  assert.equal(result.timeline[2].launchedThisHour, 0);

  assert.deepEqual(
    result.events.map((event) => [event.hour, event.type, event.delta]),
    [
      [1, 'scale-out', 7],
      [2, 'scale-in', -7],
    ]
  );
  assert.equal(result.events[0].effectiveHour, 2);
  assert.equal(result.events[1].effectiveHour, 2);

  assert.equal(result.slaBreachHours.length, 1);
  assert.equal(result.slaBreachHours[0].hour, 1);

  assert.equal(result.summary.fixedProvisioningInstances, 8);
  assert.equal(result.summary.totalSimulatedCost, 24 * 1 * 4); // 96
  assert.equal(result.summary.fixedCostDaily, 8 * 24 * 4); // 768
  assert.equal(result.summary.moneySavedDaily, 672);
  assert.equal(result.summary.moneySavedPct, 87.5);
  assert.equal(result.summary.scaleOutEventCount, 1);
  assert.equal(result.summary.scaleInEventCount, 1);
  assert.equal(result.summary.overProvisioningWastePct, 83.85); // (192 - 31) / 192
});

test('simulator: instances never exceed maxInstances; the cap causes breach hours', () => {
  const result = sim({ traffic: flat(1000), initialInstances: 3, maxInstances: 3 });
  assert.equal(result.timeline.length, 24);
  assert.ok(result.timeline.every((entry) => entry.runningInstances === 3));
  assert.ok(result.timeline.every((entry) => entry.neededInstances === 15));
  assert.ok(result.timeline.every((entry) => entry.slaBreach === true));
  assert.ok(result.timeline.every((entry) => entry.breachCause === 'max-instances-cap'));
  assert.equal(result.events.length, 0); // already at max
  assert.equal(result.slaBreachHours.length, 24);
  assert.equal(result.summary.totalSimulatedCost, 3 * 24 * 4); // 288
  assert.equal(result.summary.fixedCostDaily, 15 * 24 * 4); // 1440
  assert.equal(result.summary.overProvisioningWastePct, 0); // flat load needs 15 all day
});

test('simulator: minInstances is a floor even with zero traffic', () => {
  const result = sim({ traffic: flat(0), initialInstances: 2, minInstances: 2, maxInstances: 5 });
  assert.ok(result.timeline.every((entry) => entry.neededInstances === 2));
  assert.ok(result.timeline.every((entry) => entry.runningInstances === 2));
  assert.equal(result.summary.totalSimulatedCost, 2 * 24 * 4);
  assert.equal(result.events.length, 0);
  assert.equal(result.slaBreachHours.length, 0);
});

test('simulator: PaaS scales one instance at a time (rate card rule)', () => {
  const traffic = flat(10);
  traffic[1] = 1000; // needs 10 PaaS instances
  traffic[2] = 1000;
  const result = sim({ traffic, instanceType: 'paas', initialInstances: 1, maxInstances: 10 });

  assert.equal(result.instanceType.id, 'paas');
  assert.equal(result.policy.typeStepLimitPerHour, 1);
  assert.equal(result.policy.effectiveScaleOutStepPerHour, 1);
  assert.equal(result.policy.effectiveScaleInStepPerHour, 1);
  assert.equal(result.timeline[1].neededInstances, 10);
  assert.equal(result.timeline[1].runningInstances, 1);
  assert.equal(result.timeline[1].launchedThisHour, 1);
  assert.equal(result.timeline[2].runningInstances, 2); // one more launched at hour 1, one at hour 2
  assert.equal(result.timeline[2].launchedThisHour, 1);
  assert.deepEqual(
    result.events.map((event) => [event.hour, event.type, event.delta]),
    [
      [1, 'scale-out', 1],
      [2, 'scale-out', 1],
      [3, 'scale-in', -1],
      [4, 'scale-in', -1],
    ]
  );
  assert.equal(result.slaBreachHours.length, 2); // hours 01:00 and 02:00
  // Running: h0=1, h1=1, h2=2, then h3=2 (one removed), h4..23=1
  assert.equal(result.summary.totalSimulatedCost, (1 + 1 + 2 + 2 + 20 * 1) * 6);
});

test('simulator: scale-out step policy limits growth per hour', () => {
  const result = sim({ traffic: flat(500), initialInstances: 1, maxInstances: 10, policy: { scaleOutStep: 2, scaleInStep: 0, cooldownHours: 0 } });
  // needed = ceil(500/70) = 8 every hour; grows by 2 per hour: 1 -> 3 -> 5 -> 7 -> 8
  assert.deepEqual(result.timeline.slice(0, 6).map((entry) => entry.runningInstances), [1, 3, 5, 7, 8, 8]);
  assert.equal(result.events.length, 4);
  assert.deepEqual(result.events.map((event) => event.delta), [2, 2, 2, 1]);
  assert.deepEqual(result.slaBreachHours.map((entry) => entry.hour), [0, 1, 2, 3]);
  assert.ok(result.timeline.every((entry) => entry.runningInstances <= 8 && entry.runningInstances <= 10));
});

test('simulator: cooldown slows consecutive scaling events', () => {
  const result = sim({ traffic: flat(500), initialInstances: 1, maxInstances: 10, policy: { scaleOutStep: 0, scaleInStep: 0, cooldownHours: 1 } });
  // Event at hour 0 (launch 7 -> 8 online from hour 1); cooldown 1 blocks hour 1 but nothing else is needed.
  assert.equal(result.timeline[0].launchedThisHour, 7);
  assert.equal(result.timeline[1].runningInstances, 8);
  assert.equal(result.events.length, 1);
  assert.equal(result.summary.slaBreachCount, 1);
});

test('simulator: deterministic - identical inputs give identical results', () => {
  const { getTemplateCurve } = require('../config/trafficTemplates');
  const input = {
    traffic: getTemplateCurve('food-delivery'),
    template: 'food-delivery',
    instanceType: 'iaas-medium',
    initialInstances: 1,
    minInstances: 1,
    maxInstances: 8,
    policy: { scaleOutStep: 0, scaleInStep: 0, cooldownHours: 0 },
  };
  const first = simulateScaling(input);
  const second = simulateScaling(input);
  assert.deepEqual(first, second);
  assert.equal(first.deterministic, true);
  assert.ok(first.timeline.every((entry) => entry.runningInstances >= 1 && entry.runningInstances <= 8));
  assert.equal(first.summary.slaBreachCount, first.slaBreachHours.length);
  assert.equal(first.summary.scaleOutEventCount + first.summary.scaleInEventCount, first.events.length);
});

// ---------------------------------------------------------------------------
// Advisors
// ---------------------------------------------------------------------------
const SERVICE_BASE = {
  appType: 'web-app',
  control: 'medium',
  expertise: 'medium',
  budget: 'medium',
  maintenance: 'shared',
  scalability: 'medium',
  customization: 'medium',
  infraPreference: 'no-preference',
  needsOsControl: false,
};

const DEPLOYMENT_BASE = {
  security: 'medium',
  budget: 'medium',
  dataSensitivity: 'medium',
  infraControl: 'medium',
  scalability: 'medium',
  compliance: 'standard',
  orgRequirement: 'single-org',
  dataOnCampus: false,
};

test('service-model advisor uses rules, not fixed answers', () => {
  const iaas = recommendServiceModel({
    ...SERVICE_BASE,
    appType: 'custom-legacy',
    control: 'high',
    expertise: 'high',
    maintenance: 'customer',
    customization: 'high',
    infraPreference: 'servers',
    needsOsControl: true,
  });
  assert.equal(iaas.recommended, 'IaaS');
  assert.ok(iaas.scores.IaaS > iaas.scores.PaaS && iaas.scores.IaaS > iaas.scores.SaaS);
  assert.ok(iaas.appliedRules.some((rule) => rule.id === 'os-control-needed'));
  assert.ok(iaas.reasons.length > 0);
  assert.equal(iaas.details.customerManages.length > 0, true);
  assert.equal(iaas.comparison.length, 3);

  const saas = recommendServiceModel({
    ...SERVICE_BASE,
    appType: 'erp-crm',
    control: 'low',
    expertise: 'low',
    budget: 'low',
    maintenance: 'provider',
    customization: 'low',
    infraPreference: 'ready-app',
  });
  assert.equal(saas.recommended, 'SaaS');
  assert.ok(saas.scores.SaaS > saas.scores.PaaS && saas.scores.SaaS > saas.scores.IaaS);

  const paas = recommendServiceModel({
    ...SERVICE_BASE,
    appType: 'web-app',
    control: 'medium',
    expertise: 'medium',
    budget: 'low',
    maintenance: 'shared',
    scalability: 'high',
    customization: 'medium',
    infraPreference: 'code',
  });
  assert.equal(paas.recommended, 'PaaS');

  // Changing one input changes the outcome: control goes high + maintenance customer -> IaaS
  const flipped = recommendServiceModel({ ...paas.inputs, control: 'high', maintenance: 'customer', infraPreference: 'servers' });
  assert.equal(flipped.recommended, 'IaaS');

  // Ties are broken deterministically (PaaS first)
  const tie = recommendServiceModel({ ...SERVICE_BASE, appType: 'other', control: 'low', expertise: 'high', budget: 'high', maintenance: 'shared', scalability: 'low', customization: 'high', infraPreference: 'code' });
  assert.deepEqual(tie.tieBreakOrder, ['PaaS', 'IaaS', 'SaaS']);
  assert.equal(tie.recommended, tie.ranking[0]);

  // Every comparison row has the required explanation fields
  for (const row of iaas.comparison) {
    for (const key of ['name', 'customerManages', 'providerManages', 'controlLevel', 'flexibility', 'maintenance', 'scalability', 'costConsiderations', 'examples', 'advantages', 'disadvantages']) {
      assert.ok(row[key] !== undefined && row[key] !== null, `${row.id} missing ${key}`);
    }
  }
});

test('deployment-model advisor uses transparent rules', () => {
  const privateCloud = recommendDeploymentModel({
    ...DEPLOYMENT_BASE,
    security: 'high',
    budget: 'high',
    dataSensitivity: 'high',
    infraControl: 'high',
    scalability: 'low',
    compliance: 'strict',
    orgRequirement: 'campus-only',
    dataOnCampus: true,
  });
  assert.equal(privateCloud.recommended, 'Private');
  assert.ok(privateCloud.scores.Private > privateCloud.scores.Hybrid);
  assert.ok(privateCloud.appliedRules.some((rule) => rule.id === 'data-on-campus'));

  const hybrid = recommendDeploymentModel({ ...DEPLOYMENT_BASE });
  assert.equal(hybrid.recommended, 'Hybrid');

  const publicCloud = recommendDeploymentModel({
    security: 'low',
    budget: 'low',
    dataSensitivity: 'low',
    infraControl: 'low',
    scalability: 'high',
    compliance: 'none',
    orgRequirement: 'public-reach',
    dataOnCampus: false,
  });
  assert.equal(publicCloud.recommended, 'Public');

  const community = recommendDeploymentModel({
    ...DEPLOYMENT_BASE,
    orgRequirement: 'shared-similar-orgs',
  });
  assert.equal(community.recommended, 'Community');

  // Data on campus + low budget + high scalability -> hybrid (private core + cloud burst)
  const campusHybrid = recommendDeploymentModel({
    security: 'low',
    budget: 'low',
    dataSensitivity: 'low',
    infraControl: 'low',
    scalability: 'high',
    compliance: 'none',
    orgRequirement: 'single-org',
    dataOnCampus: true,
  });
  assert.equal(campusHybrid.recommended, 'Hybrid');
  assert.ok(['Private', 'Hybrid'].includes(campusHybrid.recommended));
  assert.ok(campusHybrid.reasons.length > 0);
  assert.equal(campusHybrid.comparison.length, 4);
  for (const row of privateCloud.comparison) {
    for (const key of ['name', 'benefits', 'limitations', 'costImplications', 'useCases', 'ownership', 'security', 'scalability', 'bestFor']) {
      assert.ok(row[key] !== undefined && row[key] !== null, `${row.id} missing ${key}`);
    }
  }
});

// ---------------------------------------------------------------------------
// Plain-English parser
// ---------------------------------------------------------------------------
test('plain-English parser extracts workload fields', () => {
  const food = parseWorkloadDescription(
    'Food delivery app for 2,500 users, 250 GB storage, 150 GB data out per month, needs OS-level control, data must stay on campus'
  );
  assert.equal(food.fields.users, 2500);
  assert.equal(food.fields.storageGB, 250);
  assert.equal(food.fields.dataOutGB, 150);
  assert.equal(food.fields.needsOsControl, true);
  assert.equal(food.fields.dataOnCampus, true);
  assert.equal(food.fields.template, 'food-delivery');

  const college = parseWorkloadDescription(
    'College ERP for 800 students with 100 GB storage and 50 GB data out. No OS control needed. Public cloud is fine.'
  );
  assert.equal(college.fields.users, 800);
  assert.equal(college.fields.storageGB, 100);
  assert.equal(college.fields.dataOutGB, 50);
  assert.equal(college.fields.needsOsControl, false);
  assert.equal(college.fields.dataOnCampus, false);
  assert.equal(college.fields.template, 'college-erp');

  const storageTb = parseWorkloadDescription('Analytics dashboard with 2 TB storage for 300 employees');
  assert.equal(storageTb.fields.users, 300);
  assert.equal(storageTb.fields.storageGB, 2048);

  const nothing = parseWorkloadDescription('hello world');
  assert.equal(nothing.matched.length, 0);
  assert.ok(nothing.notes.length > 0);
});
