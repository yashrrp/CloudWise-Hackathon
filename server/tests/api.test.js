'use strict';

/**
 * REST API tests (supertest against the Express app).
 * The database is not reachable in this test run, so saved scenarios use the
 * documented in-memory fallback. tests/db.test.js covers MongoDB persistence.
 */

process.env.NODE_ENV = 'test';
process.env.ROLL_NO = 'TESTROLL001';
process.env.COMMIT_SHA = 'abc1234';
delete process.env.CORS_ORIGIN;
delete process.env.MONGODB_URI;

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../app');

const flat = (value) => Array.from({ length: 24 }, () => value);

const FLAT_WORKLOAD = {
  users: 100,
  traffic: flat(70),
  storageGB: 100,
  dataOutGB: 50,
  needsOsControl: false,
  dataOnCampus: false,
};

const SERVICE_INPUT = {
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

const DEPLOYMENT_INPUT = {
  security: 'high',
  budget: 'high',
  dataSensitivity: 'high',
  infraControl: 'high',
  scalability: 'low',
  compliance: 'strict',
  orgRequirement: 'campus-only',
  dataOnCampus: true,
};

const SIM_INPUT = {
  traffic: flat(100),
  instanceType: 'iaas-small',
  initialInstances: 1,
  minInstances: 1,
  maxInstances: 10,
};

// ---------------------------------------------------------------------------
test('GET /health returns roll number, problem 2 and commit', async () => {
  const res = await request(app).get('/health');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /application\/json/);
  assert.equal(res.body.roll_no, 'TESTROLL001');
  assert.equal(res.body.problem, 2);
  assert.equal(res.body.commit, 'abc1234');
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.service, 'cloudwise-api');
  assert.equal(res.body.database, 'memory-fallback');

  const alias = await request(app).get('/api/health');
  assert.equal(alias.status, 200);
  assert.equal(alias.body.problem, 2);
});

test('GET /api/rates returns the official rate card and parameters', async () => {
  const res = await request(app).get('/api/rates');
  assert.equal(res.status, 200);
  assert.equal(res.body.provider, 'ABES Cloud');
  assert.equal(res.body.currency, 'INR');
  assert.deepEqual(res.body.systemParameters.targetUtilisation, 0.7);
  assert.equal(res.body.systemParameters.minInstances, 1);
  assert.equal(res.body.systemParameters.scaleUpDelayHours, 1);
  assert.equal(res.body.systemParameters.daysPerMonth, 30);
  assert.equal(res.body.systemParameters.hoursPerMonth, 720);
  assert.deepEqual(
    res.body.rateCard.compute.iaas.map((vm) => [vm.label, vm.hourlyRate, vm.capacityRps]),
    [
      ['IaaS VM Small', 4, 100],
      ['IaaS VM Medium', 8, 200],
      ['IaaS VM Large', 16, 400],
    ]
  );
  assert.equal(res.body.rateCard.compute.reservedIaas.discount, 0.4);
  assert.equal(res.body.rateCard.compute.paas.hourlyRate, 6);
  assert.equal(res.body.rateCard.compute.paas.capacityRps, 150);
  assert.equal(res.body.rateCard.compute.saas.perUserPerMonth, 150);
  assert.equal(res.body.rateCard.compute.onPremise.oneTimeCost, 240000);
  assert.equal(res.body.rateCard.compute.onPremise.monthlyUpkeep, 3000);
  assert.equal(res.body.rateCard.compute.onPremise.capacityRps, 400);
  assert.equal(res.body.rateCard.storagePerGBMonth, 2);
  assert.equal(res.body.rateCard.dataTransferPerGB, 5);
});

test('GET /api/templates returns two 24-hour traffic templates', async () => {
  const res = await request(app).get('/api/templates');
  assert.equal(res.status, 200);
  assert.equal(res.body.templates.length, 2);
  const ids = res.body.templates.map((template) => template.id).sort();
  assert.deepEqual(ids, ['college-erp', 'food-delivery']);
  for (const template of res.body.templates) {
    assert.equal(template.curve.length, 24);
    assert.ok(template.curve.every((value) => typeof value === 'number' && value >= 0));
  }
});

test('GET /api/advisor/rules lists every rule for both advisors and the engines', async () => {
  const res = await request(app).get('/api/advisor/rules');
  assert.equal(res.status, 200);
  assert.ok(res.body.serviceModel.rules.length >= 25);
  assert.ok(res.body.deploymentModel.rules.length >= 15);
  assert.deepEqual(res.body.serviceModel.tieBreakOrder, ['PaaS', 'IaaS', 'SaaS']);
  assert.deepEqual(res.body.deploymentModel.tieBreakOrder, ['Hybrid', 'Public', 'Private', 'Community']);
  for (const rule of [...res.body.serviceModel.rules, ...res.body.deploymentModel.rules]) {
    assert.ok(rule.id && rule.when && rule.effects && Object.keys(rule.effects).length > 0);
    assert.equal(rule.match, undefined); // functions are never serialised
  }
  assert.ok(res.body.costEngine.ratingRules.length >= 8);
  assert.ok(res.body.scalingEngine.rules.length >= 8);
});

// ---------------------------------------------------------------------------
// Cost engine API
// ---------------------------------------------------------------------------
test('POST /api/estimate returns the full cost breakdown with hand-checked values', async () => {
  const res = await request(app).post('/api/estimate').send(FLAT_WORKLOAD);
  assert.equal(res.status, 200);
  assert.equal(res.body.options.length, 5);
  const byId = Object.fromEntries(res.body.options.map((option) => [option.id, option]));

  assert.equal(byId['iaas-ondemand'].computeMonthly, 2880);
  assert.equal(byId['iaas-ondemand'].storageMonthly, 200);
  assert.equal(byId['iaas-ondemand'].transferMonthly, 250);
  assert.equal(byId['iaas-ondemand'].totalMonthly, 3330);
  assert.equal(byId['iaas-ondemand'].dailyCost, 111);
  assert.equal(byId['iaas-reserved'].computeMonthly, 1728);
  assert.equal(byId['iaas-reserved'].totalMonthly, 2178);
  assert.equal(byId.paas.computeMonthly, 4320);
  assert.equal(byId.saas.computeMonthly, 15000);
  assert.equal(byId['on-premise'].computeMonthly, 9666.67);

  assert.equal(res.body.summary.cheapestSuitable.id, 'iaas-reserved');
  assert.equal(res.body.summary.cheapestSuitable.totalMonthly, 2178);
  assert.equal(res.body.bonus.mixedPlan.totalMonthly, 2178);
  assert.equal(res.body.bonus.breakEven.breakEvenMonth, null);
  assert.equal(res.body.parameters.targetUtilisation, 0.7);
  assert.deepEqual(res.body.workload.traffic, flat(70));

  const alias = await request(app).post('/api/cost/calculate').send(FLAT_WORKLOAD);
  assert.equal(alias.status, 200);
  assert.deepEqual(alias.body, res.body); // the two endpoints share one engine
});

test('POST /api/estimate accepts a template and respects suitability', async () => {
  const res = await request(app).post('/api/estimate').send({
    users: 800,
    template: 'college-erp',
    storageGB: 100,
    dataOutGB: 50,
    needsOsControl: true,
    dataOnCampus: true,
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.workload.template, 'college-erp');
  assert.equal(res.body.workload.traffic.length, 24);
  const byId = Object.fromEntries(res.body.options.map((option) => [option.id, option]));
  assert.equal(byId['iaas-ondemand'].suitable, false);
  assert.equal(byId['iaas-reserved'].suitable, false);
  assert.equal(byId.paas.suitable, false);
  assert.equal(byId.saas.suitable, false);
  assert.equal(byId['on-premise'].suitable, true);
  assert.equal(res.body.summary.cheapestSuitable.id, 'on-premise');
  assert.equal(res.body.summary.cheapestOverall.id, 'iaas-ondemand');
  assert.equal(res.body.requirements.applied.length, 2);
  assert.equal(res.body.recommendation.serviceModel.recommended, 'IaaS');
  assert.equal(res.body.recommendation.deploymentModel.recommended, 'Private');
  assert.ok(res.body.recommendation.serviceModel.reasons.length > 0);
  assert.ok(res.body.recommendation.deploymentModel.reasons.length > 0);
});

test('POST /api/estimate accepts zero values with no negative costs', async () => {
  const res = await request(app)
    .post('/api/estimate')
    .send({ users: 0, traffic: flat(0), storageGB: 0, dataOutGB: 0, needsOsControl: false, dataOnCampus: false });
  assert.equal(res.status, 200);
  for (const option of res.body.options) {
    assert.ok(option.totalMonthly >= 0);
    assert.ok(option.computeMonthly >= 0);
    assert.ok(option.storageMonthly >= 0);
    assert.ok(option.transferMonthly >= 0);
  }
  assert.equal(res.body.options.find((option) => option.id === 'saas').totalMonthly, 0);
});

test('POST /api/estimate rejects invalid inputs with 400 and field details', async () => {
  const cases = [
    [{}, 'traffic'],
    [{ users: -1, traffic: flat(10) }, 'users'],
    [{ users: 1.5, traffic: flat(10) }, 'users'],
    [{ users: '800', traffic: flat(10) }, 'users'],
    [{ traffic: flat(10), storageGB: -5 }, 'storageGB'],
    [{ traffic: flat(10), dataOutGB: 'lots' }, 'dataOutGB'],
    [{ traffic: [1, 2, 3] }, 'traffic'],
    [{ traffic: flat(-1) }, 'traffic'],
    [{ traffic: flat('a') }, 'traffic'],
    [{ template: 'unknown-template' }, 'template'],
    [{ traffic: flat(10), needsOsControl: 'yes' }, 'needsOsControl'],
    [{ traffic: flat(10), dataOnCampus: 1 }, 'dataOnCampus'],
  ];
  for (const [body, field] of cases) {
    const res = await request(app).post('/api/estimate').send(body);
    assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body).slice(0, 60)}`);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error, 'ValidationError');
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some((item) => item.field === field || item.field.startsWith(field)), `expected a detail for ${field}`);
  }

  const badJson = await request(app).post('/api/estimate').set('Content-Type', 'application/json').send('{"users": 10,');
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.error, 'InvalidJson');

  const arrayBody = await request(app).post('/api/estimate').send([1, 2, 3]);
  assert.equal(arrayBody.status, 400);
});

// ---------------------------------------------------------------------------
// Advisor APIs
// ---------------------------------------------------------------------------
test('POST /api/advisor/service-model recommends PaaS, IaaS and SaaS for matching inputs', async () => {
  const paas = await request(app).post('/api/advisor/service-model').send(SERVICE_INPUT);
  assert.equal(paas.status, 200);
  assert.equal(paas.body.recommended, 'PaaS');
  assert.equal(paas.body.comparison.length, 3);
  assert.ok(paas.body.reasons.length > 0);
  assert.ok(paas.body.details.customerManages.length > 0);
  assert.ok(paas.body.details.providerManages.length > 0);
  assert.ok(paas.body.scores.PaaS > paas.body.scores.IaaS);

  const iaas = await request(app)
    .post('/api/advisor/service-model')
    .send({ ...SERVICE_INPUT, appType: 'custom-legacy', control: 'high', expertise: 'high', maintenance: 'customer', customization: 'high', infraPreference: 'servers', needsOsControl: true });
  assert.equal(iaas.status, 200);
  assert.equal(iaas.body.recommended, 'IaaS');
  assert.ok(iaas.body.details.advantages.length > 0);

  const saas = await request(app)
    .post('/api/advisor/service-model')
    .send({ ...SERVICE_INPUT, appType: 'erp-crm', control: 'low', expertise: 'low', maintenance: 'provider', customization: 'low', infraPreference: 'ready-app', scalability: 'low' });
  assert.equal(saas.status, 200);
  assert.equal(saas.body.recommended, 'SaaS');
});

test('POST /api/advisor/service-model validates required inputs', async () => {
  const missing = await request(app).post('/api/advisor/service-model').send({});
  assert.equal(missing.status, 400);
  assert.equal(missing.body.details.length >= 8, true);

  const invalid = await request(app).post('/api/advisor/service-model').send({ ...SERVICE_INPUT, control: 'ultra', needsOsControl: 'maybe' });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.body.details.some((item) => item.field === 'control'));
  assert.ok(invalid.body.details.some((item) => item.field === 'needsOsControl'));
});

test('POST /api/advisor/deployment-model recommends Private, Hybrid, Public and Community', async () => {
  const privateCloud = await request(app).post('/api/advisor/deployment-model').send(DEPLOYMENT_INPUT);
  assert.equal(privateCloud.status, 200);
  assert.equal(privateCloud.body.recommended, 'Private');
  assert.equal(privateCloud.body.comparison.length, 4);
  assert.ok(privateCloud.body.details.benefits.length > 0);
  assert.ok(privateCloud.body.details.limitations.length > 0);
  assert.ok(privateCloud.body.reasons.some((line) => line.includes('on campus')));

  const base = { ...DEPLOYMENT_INPUT, security: 'medium', budget: 'medium', dataSensitivity: 'medium', infraControl: 'medium', scalability: 'medium', compliance: 'standard', orgRequirement: 'single-org', dataOnCampus: false };
  const hybrid = await request(app).post('/api/advisor/deployment-model').send(base);
  assert.equal(hybrid.body.recommended, 'Hybrid');

  const publicCloud = await request(app).post('/api/advisor/deployment-model').send({ security: 'low', budget: 'low', dataSensitivity: 'low', infraControl: 'low', scalability: 'high', compliance: 'none', orgRequirement: 'public-reach', dataOnCampus: false });
  assert.equal(publicCloud.body.recommended, 'Public');

  const community = await request(app).post('/api/advisor/deployment-model').send({ ...base, orgRequirement: 'shared-similar-orgs' });
  assert.equal(community.body.recommended, 'Community');

  const invalid = await request(app).post('/api/advisor/deployment-model').send({ ...base, security: 'extreme', compliance: 'military' });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.body.details.some((item) => item.field === 'security'));
  assert.ok(invalid.body.details.some((item) => item.field === 'compliance'));

  const missing = await request(app).post('/api/advisor/deployment-model').send({});
  assert.equal(missing.status, 400);
});

// ---------------------------------------------------------------------------
// Auto-scaling simulator API
// ---------------------------------------------------------------------------
test('POST /api/scaling/simulate runs a deterministic 24-hour simulation', async () => {
  const first = await request(app).post('/api/scaling/simulate').send(SIM_INPUT);
  assert.equal(first.status, 200);
  assert.equal(first.body.timeline.length, 24);
  assert.equal(first.body.summary.totalSimulatedCost, 188);
  assert.equal(first.body.summary.fixedCostDaily, 192);
  assert.equal(first.body.summary.moneySavedDaily, 4);
  assert.equal(first.body.summary.slaBreachCount, 1);
  assert.equal(first.body.summary.scaleOutEventCount, 1);
  assert.equal(first.body.summary.scaleInEventCount, 0);
  assert.equal(first.body.slaBreachHours.length, 1);
  assert.equal(first.body.slaBreachHours[0].cause, 'scale-up-delay');
  assert.equal(first.body.events[0].type, 'scale-out');
  assert.equal(first.body.simulated, true);
  assert.equal(first.body.deterministic, true);

  const second = await request(app).post('/api/scaling/simulate').send(SIM_INPUT);
  assert.deepEqual(second.body, first.body);

  // Instance count never violates the configured limits at any hour.
  for (const entry of first.body.timeline) {
    assert.ok(entry.runningInstances >= SIM_INPUT.minInstances);
    assert.ok(entry.runningInstances <= SIM_INPUT.maxInstances);
    assert.ok(entry.neededInstances >= 1);
    assert.ok(entry.cost >= 0);
  }
});

test('POST /api/scaling/simulate accepts a template and keeps instances inside limits', async () => {
  const res = await request(app).post('/api/scaling/simulate').send({
    template: 'food-delivery',
    instanceType: 'paas',
    initialInstances: 1,
    minInstances: 1,
    maxInstances: 6,
    policy: { scaleOutStep: 0, scaleInStep: 0, cooldownHours: 0 },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.workload.template, 'food-delivery');
  assert.equal(res.body.instanceType.id, 'paas');
  assert.equal(res.body.policy.effectiveScaleOutStepPerHour, 1);
  assert.equal(res.body.timeline.length, 24);
  for (const entry of res.body.timeline) {
    assert.ok(entry.runningInstances >= 1 && entry.runningInstances <= 6);
    assert.equal(entry.slaBreach, entry.runningInstances < entry.neededInstances);
    if (entry.slaBreach) assert.ok(['scale-up-delay', 'max-instances-cap'].includes(entry.breachCause));
  }
  assert.equal(res.body.summary.slaBreachCount, res.body.slaBreachHours.length);
});

test('POST /api/scaling/simulate rejects invalid limits, types and curves', async () => {
  const cases = [
    [{ instanceType: 'iaas-small' }, 'traffic'],
    [{ ...SIM_INPUT, instanceType: 'supercomputer' }, 'instanceType'],
    [{ ...SIM_INPUT, initialInstances: 0 }, 'initialInstances'],
    [{ ...SIM_INPUT, initialInstances: 11 }, 'initialInstances'],
    [{ ...SIM_INPUT, minInstances: 0 }, 'minInstances'],
    [{ ...SIM_INPUT, maxInstances: 0 }, 'maxInstances'],
    [{ ...SIM_INPUT, minInstances: 5, maxInstances: 3, initialInstances: 3 }, 'maxInstances'],
    [{ ...SIM_INPUT, maxInstances: 1001 }, 'maxInstances'],
    [{ ...SIM_INPUT, initialInstances: 2.5 }, 'initialInstances'],
    [{ ...SIM_INPUT, traffic: [1, 2, 3] }, 'traffic'],
    [{ ...SIM_INPUT, traffic: flat(-10) }, 'traffic'],
    [{ ...SIM_INPUT, policy: { scaleOutStep: -1 } }, 'scaleOutStep'],
    [{ ...SIM_INPUT, policy: { cooldownHours: 99 } }, 'cooldownHours'],
    [{ ...SIM_INPUT, minInstances: 'two' }, 'minInstances'],
  ];
  for (const [body, field] of cases) {
    const res = await request(app).post('/api/scaling/simulate').send(body);
    assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body).slice(0, 80)}`);
    assert.equal(res.body.error, 'ValidationError');
    assert.ok(res.body.details.some((item) => item.field === field || item.field.startsWith(field)), `expected detail for ${field}`);
  }
});

// ---------------------------------------------------------------------------
// Plain-English parser API
// ---------------------------------------------------------------------------
test('POST /api/workload/parse fills fields from plain English', async () => {
  const res = await request(app)
    .post('/api/workload/parse')
    .send({ text: 'Food delivery app for 500 users, 300 GB storage, 50 GB data transfer, needs OS-level control, data must stay on campus' });
  assert.equal(res.status, 200);
  assert.equal(res.body.fields.users, 500);
  assert.equal(res.body.fields.storageGB, 300);
  assert.equal(res.body.fields.dataOutGB, 50);
  assert.equal(res.body.fields.needsOsControl, true);
  assert.equal(res.body.fields.dataOnCampus, true);
  assert.equal(res.body.fields.template, 'food-delivery');
  assert.ok(res.body.matched.length >= 5);

  const invalid = await request(app).post('/api/workload/parse').send({});
  assert.equal(invalid.status, 400);
  const empty = await request(app).post('/api/workload/parse').send({ text: '   ' });
  assert.equal(empty.status, 400);
  const tooLong = await request(app).post('/api/workload/parse').send({ text: 'x'.repeat(2001) });
  assert.equal(tooLong.status, 400);
});

// ---------------------------------------------------------------------------
// Reports / saved scenarios
// ---------------------------------------------------------------------------
let savedWithSimulationId;
let savedSimpleId;

test('reports start empty and saving recomputes results on the server', async () => {
  const empty = await request(app).get('/api/reports');
  assert.equal(empty.status, 200);
  assert.equal(empty.body.total, 0);
  assert.deepEqual(empty.body.reports, []);

  const created = await request(app)
    .post('/api/reports')
    .send({
      name: 'Flat 70 req/s test scenario',
      notes: 'Created by the automated API test.',
      workload: FLAT_WORKLOAD,
      estimate: { fake: true }, // must be ignored: the server recomputes
      simulationInput: { instanceType: 'iaas-small', initialInstances: 1, maxInstances: 10 },
    });
  assert.equal(created.status, 201);
  assert.match(created.body.id, /^[a-f0-9]{24}$/);
  assert.equal(created.body.sharePath, `/scenario/${created.body.id}`);
  assert.equal(created.body.scenario.estimate.fake, undefined);
  assert.equal(created.body.scenario.estimate.summary.cheapestSuitable.totalMonthly, 2178);
  // 70 req/s needs 1 Small instance every hour: 1 initial instance means no scaling events.
  assert.equal(created.body.scenario.simulation.summary.totalSimulatedCost, 96);
  assert.equal(created.body.scenario.simulation.summary.fixedCostDaily, 96);
  assert.equal(created.body.scenario.simulation.slaBreachHours.length, 0);
  assert.equal(created.body.scenario.workload.traffic.length, 24);
  savedWithSimulationId = created.body.id;

  const second = await request(app)
    .post('/api/reports')
    .send({ name: 'College ERP without simulation', workload: { users: 800, template: 'college-erp', storageGB: 100, dataOutGB: 50 } });
  assert.equal(second.status, 201);
  assert.equal(second.body.scenario.simulation, null);
  assert.equal(second.body.scenario.workload.template, 'college-erp');
  savedSimpleId = second.body.id;

  const list = await request(app).get('/api/reports');
  assert.equal(list.status, 200);
  assert.equal(list.body.total, 2);
  assert.equal(list.body.count, 2);
  assert.equal(list.body.reports[0].id, savedSimpleId); // newest first
  assert.equal(list.body.reports[0].simulation, null);
  assert.equal(list.body.reports[1].simulation.slaBreachCount, 0);
  assert.equal(list.body.reports[1].cheapestSuitable.id, 'iaas-reserved');
});

test('GET /api/reports supports limit and search filters', async () => {
  const limited = await request(app).get('/api/reports?limit=1');
  assert.equal(limited.status, 200);
  assert.equal(limited.body.count, 1);
  assert.equal(limited.body.total, 2);

  const searched = await request(app).get('/api/reports?search=college');
  assert.equal(searched.status, 200);
  assert.equal(searched.body.total, 1);
  assert.equal(searched.body.reports[0].id, savedSimpleId);

  const regexSafe = await request(app).get('/api/reports?search=' + encodeURIComponent('a+b*('));
  assert.equal(regexSafe.status, 200);
  assert.equal(regexSafe.body.total, 0);

  const badLimit = await request(app).get('/api/reports?limit=0');
  assert.equal(badLimit.status, 400);
  const hugeLimit = await request(app).get('/api/reports?limit=101');
  assert.equal(hugeLimit.status, 400);
});

test('GET /api/reports/:id returns the full scenario and 404 for unknown ids', async () => {
  const res = await request(app).get(`/api/reports/${savedWithSimulationId}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.id, savedWithSimulationId);
  assert.equal(res.body.options, undefined);
  assert.equal(res.body.estimate.options.length, 5);
  assert.equal(res.body.simulation.timeline.length, 24);

  const unknown = await request(app).get('/api/reports/aaaaaaaaaaaaaaaaaaaaaaaa');
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.error, 'NotFound');

  const malformed = await request(app).get('/api/reports/not-a-valid-id');
  assert.equal(malformed.status, 404);
});

test('export endpoints return CSV and PDF; bad formats are rejected', async () => {
  const csv = await request(app).get(`/api/reports/${savedWithSimulationId}/export?format=csv`);
  assert.equal(csv.status, 200);
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.match(csv.headers['content-disposition'], /attachment; filename="cloudwise-scenario-/);
  assert.ok(csv.text.includes('Flat 70 req/s test scenario'));
  assert.ok(csv.text.includes('Monthly cost comparison'));
  assert.ok(csv.text.includes('Simulated 24-hour auto-scaling'));

  const pdf = await request(app)
    .get(`/api/reports/${savedWithSimulationId}/export?format=pdf`)
    .buffer(true)
    .parse((resStream, callback) => {
      const chunks = [];
      resStream.on('data', (chunk) => chunks.push(chunk));
      resStream.on('end', () => callback(null, Buffer.concat(chunks)));
    });
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers['content-type'], /application\/pdf/);
  assert.match(pdf.headers['content-disposition'], /attachment; filename="cloudwise-scenario-.*\.pdf"/);
  assert.equal(pdf.body.slice(0, 5).toString(), '%PDF-');
  assert.ok(pdf.body.length > 2000, 'PDF should contain the report content');

  const defaultFormat = await request(app).get(`/api/reports/${savedSimpleId}/export`);
  assert.equal(defaultFormat.status, 200);
  assert.match(defaultFormat.headers['content-type'], /application\/pdf/);

  const badFormat = await request(app).get(`/api/reports/${savedSimpleId}/export?format=xlsx`);
  assert.equal(badFormat.status, 400);

  const missing = await request(app).get('/api/reports/aaaaaaaaaaaaaaaaaaaaaaaa/export?format=csv');
  assert.equal(missing.status, 404);

  const allCsv = await request(app).get('/api/reports/export?format=csv');
  assert.equal(allCsv.status, 200);
  assert.match(allCsv.headers['content-type'], /text\/csv/);
  assert.ok(allCsv.text.includes('Cheapest suitable option'));
  assert.ok(allCsv.text.includes('College ERP without simulation'));

  const allPdf = await request(app).get('/api/reports/export?format=pdf');
  assert.equal(allPdf.status, 400);
});

test('POST /api/reports rejects invalid scenario input', async () => {
  const cases = [
    [{ workload: FLAT_WORKLOAD }, 'name'],
    [{ name: 'x'.repeat(81), workload: FLAT_WORKLOAD }, 'name'],
    [{ name: 'No workload' }, 'workload'],
    [{ name: 'Bad workload', workload: { users: -5, traffic: flat(10) } }, 'users'],
    [{ name: 'Bad sim', workload: FLAT_WORKLOAD, simulationInput: { instanceType: 'iaas-small', initialInstances: 99, maxInstances: 5 } }, 'initialInstances'],
    [{ name: 'Bad notes', notes: 123, workload: FLAT_WORKLOAD }, 'notes'],
  ];
  for (const [body, field] of cases) {
    const res = await request(app).post('/api/reports').send(body);
    assert.equal(res.status, 400, `expected 400 for ${field}`);
    assert.equal(res.body.error, 'ValidationError');
    assert.ok(res.body.details.some((item) => item.field === field), `expected detail for ${field}`);
  }
});

test('DELETE /api/reports/:id removes the scenario and then returns 404', async () => {
  const removed = await request(app).delete(`/api/reports/${savedWithSimulationId}`);
  assert.equal(removed.status, 200);
  assert.equal(removed.body.deleted, true);
  assert.equal(removed.body.id, savedWithSimulationId);

  const again = await request(app).delete(`/api/reports/${savedWithSimulationId}`);
  assert.equal(again.status, 404);

  const fetched = await request(app).get(`/api/reports/${savedWithSimulationId}`);
  assert.equal(fetched.status, 404);

  const remaining = await request(app).get('/api/reports');
  assert.equal(remaining.body.total, 1);
  assert.equal(remaining.body.reports[0].id, savedSimpleId);

  const malformed = await request(app).delete('/api/reports/not-valid');
  assert.equal(malformed.status, 404);
});

// ---------------------------------------------------------------------------
// General API behaviour
// ---------------------------------------------------------------------------
test('unknown routes return a JSON 404', async () => {
  const res = await request(app).get('/api/does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'NotFound');

  const root = await request(app).get('/');
  assert.equal(root.status, 404);
  assert.equal(root.body.error, 'NotFound');
});

test('CORS allows configured origins and rejects others', async () => {
  process.env.CORS_ORIGIN = 'https://cloudwise.vercel.app, http://localhost:3005';
  try {
    const allowed = await request(app).get('/api/rates').set('Origin', 'https://cloudwise.vercel.app');
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers['access-control-allow-origin'], 'https://cloudwise.vercel.app');

    const local = await request(app).get('/api/rates').set('Origin', 'http://localhost:3005');
    assert.equal(local.status, 200);

    const blocked = await request(app).get('/api/rates').set('Origin', 'https://evil.example');
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.success, false);

    const preflight = await request(app)
      .options('/api/estimate')
      .set('Origin', 'https://cloudwise.vercel.app')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type');
    assert.ok([200, 204].includes(preflight.status));
    assert.equal(preflight.headers['access-control-allow-origin'], 'https://cloudwise.vercel.app');

    // No Origin header (health checks, curl) is always allowed.
    const noOrigin = await request(app).get('/api/rates');
    assert.equal(noOrigin.status, 200);
  } finally {
    delete process.env.CORS_ORIGIN;
  }
});

// ---------------------------------------------------------------------------
// Authentication API
// ---------------------------------------------------------------------------
test('POST /api/auth/login, POST /api/auth/register and GET /api/auth/me', async () => {
  const evalLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'evaluator@abes.ac.in', password: 'cloudwise2026' });
  assert.equal(evalLogin.status, 200);
  assert.equal(evalLogin.body.user.email, 'evaluator@abes.ac.in');
  assert.equal(evalLogin.body.user.role, 'evaluator');
  assert.ok(typeof evalLogin.body.token === 'string' && evalLogin.body.token.split('.').length === 3);

  const meRes = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${evalLogin.body.token}`);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.user.email, 'evaluator@abes.ac.in');

  const badLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'evaluator@abes.ac.in', password: 'wrong-password' });
  assert.equal(badLogin.status, 401);
  assert.equal(badLogin.body.error, 'Unauthorized');

  const unauthMe = await request(app).get('/api/auth/me');
  assert.equal(unauthMe.status, 401);

  const reg = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test Student', email: 'student1@abes.ac.in', password: 'password123' });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.email, 'student1@abes.ac.in');
  assert.ok(reg.body.token);

  const studentLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'student1@abes.ac.in', password: 'password123' });
  assert.equal(studentLogin.status, 200);
  assert.equal(studentLogin.body.user.name, 'Test Student');

  const duplicate = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Duplicate', email: 'student1@abes.ac.in', password: 'password123' });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error, 'Conflict');
});
