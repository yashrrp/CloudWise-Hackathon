'use strict';

const { validateScenarioInput, isValidScenarioId } = require('../services/validation');
const { estimateCost } = require('../services/costEngine');
const { simulateScaling } = require('../services/scalingEngine');
const { ApiError } = require('../middleware/errorHandler');
const { LIMITS } = require('../config/cloudwise.config');
const repo = require('../models/scenarioRepository');
const { scenarioToCsv, scenariosListToCsv } = require('../services/csvService');
const { streamScenarioPdf } = require('../services/pdfService');

function summarizeScenario(scenario) {
  const workload = scenario.workload || {};
  const summary = (scenario.estimate && scenario.estimate.summary) || {};
  const sim = scenario.simulation;
  return {
    id: scenario.id,
    name: scenario.name,
    notes: scenario.notes,
    createdAt: scenario.createdAt,
    updatedAt: scenario.updatedAt,
    workload: {
      users: workload.users,
      template: workload.template,
      peakRps: Array.isArray(workload.traffic) && workload.traffic.length > 0 ? Math.max(...workload.traffic) : 0,
      storageGB: workload.storageGB,
      dataOutGB: workload.dataOutGB,
      needsOsControl: Boolean(workload.needsOsControl),
      dataOnCampus: Boolean(workload.dataOnCampus),
    },
    cheapestSuitable: summary.cheapestSuitable || null,
    cheapestOverall: summary.cheapestOverall || null,
    simulation: sim
      ? {
          instanceType: sim.instanceType ? sim.instanceType.id : null,
          instanceTypeLabel: sim.instanceType ? sim.instanceType.label : null,
          totalSimulatedCost: sim.summary.totalSimulatedCost,
          moneySavedDaily: sim.summary.moneySavedDaily,
          overProvisioningWastePct: sim.summary.overProvisioningWastePct,
          slaBreachCount: sim.summary.slaBreachCount,
          scaleOutEventCount: sim.summary.scaleOutEventCount,
          scaleInEventCount: sim.summary.scaleInEventCount,
        }
      : null,
  };
}

async function getScenarioOr404(id) {
  if (!isValidScenarioId(id)) throw new ApiError(404, 'Scenario not found.');
  const scenario = await repo.findScenarioById(id);
  if (!scenario) throw new ApiError(404, 'Scenario not found.');
  return scenario;
}

/** POST /api/reports - recompute estimate (and optional simulation) on the server, then save. */
async function createReport(req, res) {
  const { name, notes, workload, simulationInput } = validateScenarioInput(req.body);
  const estimate = estimateCost(workload);
  const simulation = simulationInput ? simulateScaling(simulationInput) : null;

  const storedWorkload = {
    users: workload.users,
    traffic: workload.traffic,
    template: workload.template,
    storageGB: workload.storageGB,
    dataOutGB: workload.dataOutGB,
    needsOsControl: workload.needsOsControl,
    dataOnCampus: workload.dataOnCampus,
  };
  const storedSimulationInput = simulationInput
    ? {
        instanceType: simulationInput.instanceType,
        initialInstances: simulationInput.initialInstances,
        minInstances: simulationInput.minInstances,
        maxInstances: simulationInput.maxInstances,
        policy: simulationInput.policy,
      }
    : null;

  const saved = await repo.createScenario({
    name,
    notes,
    workload: storedWorkload,
    estimate,
    simulation,
    simulationInput: storedSimulationInput,
  });

  res.status(201).json({
    id: saved.id,
    sharePath: `/scenario/${saved.id}`,
    scenario: saved,
  });
}

/** GET /api/reports?limit=&search= */
async function listReports(req, res) {
  let limit = 50;
  if (req.query.limit !== undefined) {
    const parsed = Number(req.query.limit);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > LIMITS.maxReportListLimit) {
      throw new ApiError(400, `limit must be a whole number from 1 to ${LIMITS.maxReportListLimit}.`, [
        { field: 'limit', message: `limit must be a whole number from 1 to ${LIMITS.maxReportListLimit}.` },
      ]);
    }
    limit = parsed;
  }

  let search = '';
  if (req.query.search !== undefined) {
    if (typeof req.query.search !== 'string' || req.query.search.length > 100) {
      throw new ApiError(400, 'search must be a string of at most 100 characters.', [
        { field: 'search', message: 'search must be a string of at most 100 characters.' },
      ]);
    }
    search = req.query.search;
  }

  const { total, items } = await repo.listScenarios({ limit, search });
  res.json({ total, count: items.length, reports: items.map(summarizeScenario) });
}

/** GET /api/reports/:id */
async function getReport(req, res) {
  const scenario = await getScenarioOr404(req.params.id);
  res.json(scenario);
}

/** DELETE /api/reports/:id */
async function deleteReport(req, res) {
  if (!isValidScenarioId(req.params.id)) throw new ApiError(404, 'Scenario not found.');
  const deleted = await repo.deleteScenarioById(req.params.id);
  if (!deleted) throw new ApiError(404, 'Scenario not found.');
  res.json({ success: true, deleted: true, id: req.params.id });
}

/** GET /api/reports/:id/export?format=pdf|csv */
async function exportReport(req, res) {
  const format = String(req.query.format || 'pdf').toLowerCase();
  if (format !== 'pdf' && format !== 'csv') {
    throw new ApiError(400, 'format must be pdf or csv.', [{ field: 'format', message: 'format must be pdf or csv.' }]);
  }
  const scenario = await getScenarioOr404(req.params.id);

  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="cloudwise-scenario-${scenario.id}.csv"`);
    res.send(scenarioToCsv(scenario));
    return;
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="cloudwise-scenario-${scenario.id}.pdf"`);
  await streamScenarioPdf(scenario, res);
}

/** GET /api/reports/export?format=csv - summary CSV of every saved scenario. */
async function exportAllReports(req, res) {
  const format = String(req.query.format || 'csv').toLowerCase();
  if (format !== 'csv') {
    throw new ApiError(400, 'Only format=csv is supported for the full list. Open a scenario to export its PDF.', [
      { field: 'format', message: 'Only format=csv is supported for the full list.' },
    ]);
  }
  const { items } = await repo.listScenarios({ limit: LIMITS.maxReportListLimit, search: '' });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="cloudwise-scenarios.csv"');
  res.send(scenariosListToCsv(items));
}

module.exports = {
  createReport,
  listReports,
  getReport,
  deleteReport,
  exportReport,
  exportAllReports,
};
