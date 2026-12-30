'use strict';

/** CSV export helpers for saved scenarios. */

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

function rowsToCsv(rows) {
  // UTF-8 BOM so spreadsheet apps show the rupee sign correctly.
  return '\uFEFF' + rows.map((row) => row.map(csvEscape).join(',')).join('\r\n') + '\r\n';
}

function scenarioToCsv(scenario) {
  const rows = [];
  const estimate = scenario.estimate || {};
  const workload = scenario.workload || {};
  const summary = estimate.summary || {};

  rows.push(['Section', 'Field', 'Value']);
  rows.push(['Scenario', 'Name', scenario.name]);
  rows.push(['Scenario', 'ID', scenario.id]);
  rows.push(['Scenario', 'Saved at (UTC)', scenario.createdAt]);
  if (scenario.notes) rows.push(['Scenario', 'Notes', scenario.notes]);
  rows.push(['Workload', 'Users', workload.users]);
  rows.push(['Workload', 'Traffic template', workload.template]);
  rows.push(['Workload', 'Peak traffic (req/s)', workload.traffic ? Math.max(...workload.traffic) : '']);
  rows.push(['Workload', 'Traffic curve (req/s, 00:00-23:00)', (workload.traffic || []).join(' ')]);
  rows.push(['Workload', 'Storage (GB)', workload.storageGB]);
  rows.push(['Workload', 'Data transfer out (GB)', workload.dataOutGB]);
  rows.push(['Workload', 'OS-level control needed', workload.needsOsControl ? 'Yes' : 'No']);
  rows.push(['Workload', 'Data must stay on campus', workload.dataOnCampus ? 'Yes' : 'No']);
  rows.push(['Summary', 'Cheapest suitable option', summary.cheapestSuitable ? summary.cheapestSuitable.name : 'None']);
  rows.push(['Summary', 'Cheapest suitable monthly cost (INR)', summary.cheapestSuitable ? summary.cheapestSuitable.totalMonthly : '']);
  rows.push(['Summary', 'Cheapest overall option', summary.cheapestOverall ? summary.cheapestOverall.name : '']);
  rows.push(['Summary', 'Cheapest overall monthly cost (INR)', summary.cheapestOverall ? summary.cheapestOverall.totalMonthly : '']);
  rows.push([]);

  rows.push(['Monthly cost comparison (30-day month, INR)']);
  rows.push(['Option', 'Suitable', 'Compute/month', 'Storage/month', 'Transfer/month', 'Total/month', 'Daily cost']);
  (estimate.options || []).forEach((option) => {
    rows.push([
      option.name,
      option.suitable ? 'Yes' : 'No',
      option.computeMonthly,
      option.storageMonthly,
      option.transferMonthly,
      option.totalMonthly,
      option.dailyCost,
    ]);
  });
  rows.push([]);

  if (estimate.bonus) {
    const mixed = estimate.bonus.mixedPlan;
    const be = estimate.bonus.breakEven;
    rows.push(['Bonus: mixed plan (reserved base + on-demand peaks)']);
    rows.push(['VM size', mixed.vmSize]);
    rows.push(['Reserved instances', mixed.reservedInstances]);
    rows.push(['Reserved monthly (INR)', mixed.reservedMonthly]);
    rows.push(['On-demand monthly (INR)', mixed.onDemandMonthly]);
    rows.push(['Total monthly (INR)', mixed.totalMonthly]);
    rows.push(['Saving vs pure on-demand (INR)', mixed.savingVsOnDemandMonthly]);
    rows.push([]);
    rows.push(['Bonus: on-premise break-even']);
    rows.push(['Reference cloud option', be.cloudOptionName]);
    rows.push(['Cloud monthly (INR)', be.cloudMonthly]);
    rows.push(['On-premise servers needed', be.onPremiseServers]);
    rows.push(['On-premise one-time cost (INR)', be.onPremiseOneTimeTotal]);
    rows.push(['On-premise upkeep monthly (INR)', be.onPremiseUpkeepMonthly]);
    rows.push(['Break-even month', be.breakEvenMonth === null ? 'Never' : be.breakEvenMonth]);
    rows.push(['Note', be.note]);
    rows.push([]);
  }

  if (scenario.simulation) {
    const sim = scenario.simulation;
    const s = sim.summary || {};
    rows.push(['Simulated 24-hour auto-scaling (simulated data)']);
    rows.push(['Instance type', sim.instanceType ? sim.instanceType.label : '']);
    rows.push(['Initial instances', s.initialInstances]);
    rows.push(['Minimum instances', s.minInstances]);
    rows.push(['Maximum instances', s.maxInstances]);
    rows.push(['Scale-out step per hour', sim.policy ? sim.policy.effectiveScaleOutStepPerHour || 'Unlimited' : '']);
    rows.push(['Scale-in step per hour', sim.policy ? sim.policy.effectiveScaleInStepPerHour || 'Unlimited' : '']);
    rows.push(['Cooldown hours', sim.policy ? sim.policy.cooldownHours : '']);
    rows.push(['Total simulated cost (INR, 24 h)', s.totalSimulatedCost]);
    rows.push(['Fixed-for-peak cost (INR, 24 h)', s.fixedCostDaily]);
    rows.push(['Money saved by scaling (INR)', s.moneySavedDaily]);
    rows.push(['Over-provisioning waste in fixed plan (%)', s.overProvisioningWastePct]);
    rows.push(['SLA breach hours', s.slaBreachCount]);
    rows.push(['Scale-out events', s.scaleOutEventCount]);
    rows.push(['Scale-in events', s.scaleInEventCount]);
    rows.push([]);
    rows.push(['Hour', 'Requests/s', 'Needed', 'Running', 'Fixed', 'CPU %', 'SLA breach', 'Cost (INR)']);
    (sim.timeline || []).forEach((entry) => {
      rows.push([
        entry.label,
        entry.requestsPerSecond,
        entry.neededInstances,
        entry.runningInstances,
        entry.fixedInstances,
        entry.cpuUtilisationPct,
        entry.slaBreach ? entry.breachCause : 'No',
        entry.cost,
      ]);
    });
    rows.push([]);
    rows.push(['Scaling events', 'Hour', 'Type', 'From', 'To', 'Effective from', 'Reason']);
    (sim.events || []).forEach((event) => {
      rows.push([
        '',
        event.hourLabel,
        event.type,
        event.fromInstances,
        event.toInstances,
        event.effectiveHourLabel,
        event.reason,
      ]);
    });
  }

  return rowsToCsv(rows);
}

function scenariosListToCsv(scenarios) {
  const header = [
    'ID',
    'Name',
    'Saved at (UTC)',
    'Users',
    'Template',
    'Peak traffic (req/s)',
    'Storage (GB)',
    'Data out (GB)',
    'OS control needed',
    'Data on campus',
    'Cheapest suitable option',
    'Cheapest suitable monthly (INR)',
    'Cheapest overall option',
    'Cheapest overall monthly (INR)',
    'Simulation saved',
    'Simulated cost 24h (INR)',
    'Money saved 24h (INR)',
    'SLA breach hours',
    'Scale-out events',
    'Scale-in events',
  ];
  const rows = [header];
  scenarios.forEach((scenario) => {
    const workload = scenario.workload || {};
    const estimate = scenario.estimate || {};
    const summary = estimate.summary || {};
    const sim = scenario.simulation;
    rows.push([
      scenario.id,
      scenario.name,
      scenario.createdAt,
      workload.users,
      workload.template,
      workload.traffic ? Math.max(...workload.traffic) : '',
      workload.storageGB,
      workload.dataOutGB,
      workload.needsOsControl ? 'Yes' : 'No',
      workload.dataOnCampus ? 'Yes' : 'No',
      summary.cheapestSuitable ? summary.cheapestSuitable.name : '',
      summary.cheapestSuitable ? summary.cheapestSuitable.totalMonthly : '',
      summary.cheapestOverall ? summary.cheapestOverall.name : '',
      summary.cheapestOverall ? summary.cheapestOverall.totalMonthly : '',
      sim ? 'Yes' : 'No',
      sim ? sim.summary.totalSimulatedCost : '',
      sim ? sim.summary.moneySavedDaily : '',
      sim ? sim.summary.slaBreachCount : '',
      sim ? sim.summary.scaleOutEventCount : '',
      sim ? sim.summary.scaleInEventCount : '',
    ]);
  });
  return rowsToCsv(rows);
}

module.exports = { scenarioToCsv, scenariosListToCsv, csvEscape, rowsToCsv };
