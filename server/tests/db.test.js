'use strict';

/**
 * MongoDB persistence test using mongodb-memory-server (a real MongoDB engine
 * in memory, so no Atlas account or internet database is needed for tests).
 * Verifies that saved scenarios are stored, read back and deleted through
 * MongoDB, not the in-memory fallback.
 */

process.env.NODE_ENV = 'test';
process.env.ROLL_NO = 'TESTROLL001';
process.env.COMMIT_SHA = 'abc1234';
delete process.env.CORS_ORIGIN;

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const { connectDatabase, disconnectDatabase, isMongoConnected } = require('../config/db');
const Scenario = require('../models/Scenario.model');

let mongoServer;

test.before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDatabase(mongoServer.getUri('cloudwise_test'));
  assert.equal(isMongoConnected(), true);
});

test.after(async () => {
  await disconnectDatabase();
  if (mongoServer) await mongoServer.stop();
});

test('saved scenarios persist in MongoDB and survive a fresh read', async () => {
  const health = await request(app).get('/health');
  assert.equal(health.body.database, 'mongodb-connected');

  const created = await request(app)
    .post('/api/reports')
    .send({
      name: 'MongoDB persistence test',
      notes: 'Stored in mongodb-memory-server',
      workload: { users: 100, traffic: Array.from({ length: 24 }, () => 70), storageGB: 100, dataOutGB: 50 },
      simulationInput: { instanceType: 'iaas-small', initialInstances: 1, maxInstances: 10 },
    });
  assert.equal(created.status, 201);
  const id = created.body.id;
  assert.match(id, /^[a-f0-9]{24}$/);

  // The document is really in MongoDB.
  const countInDb = await Scenario.countDocuments({ _id: new mongoose.Types.ObjectId(id) });
  assert.equal(countInDb, 1);
  const raw = await Scenario.findById(id).lean();
  assert.equal(raw.name, 'MongoDB persistence test');
  assert.equal(raw.workload.traffic.length, 24);
  assert.equal(raw.estimate.summary.cheapestSuitable.totalMonthly, 2178);
  assert.ok(raw.simulation && raw.simulation.timeline.length === 24);

  // Read back through the API (fresh request, new object from the database).
  const fetched = await request(app).get(`/api/reports/${id}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.name, 'MongoDB persistence test');
  assert.equal(fetched.body.estimate.options.length, 5);
  assert.equal(fetched.body.simulation.summary.totalSimulatedCost, 96);

  const list = await request(app).get('/api/reports');
  assert.equal(list.status, 200);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.reports[0].id, id);

  const exported = await request(app).get(`/api/reports/${id}/export?format=csv`);
  assert.equal(exported.status, 200);
  assert.ok(exported.text.includes('MongoDB persistence test'));

  const removed = await request(app).delete(`/api/reports/${id}`);
  assert.equal(removed.status, 200);
  assert.equal(await Scenario.countDocuments({}), 0);

  const afterDelete = await request(app).get(`/api/reports/${id}`);
  assert.equal(afterDelete.status, 404);
});

test('schema validation rejects invalid documents at the database layer', async () => {
  await assert.rejects(
    Scenario.create({
      name: 'Bad traffic',
      workload: { users: 10, traffic: [1, 2, 3], storageGB: 0, dataOutGB: 0 },
      estimate: {},
    }),
    /traffic must contain exactly 24/
  );
  await assert.rejects(
    Scenario.create({ name: '', workload: { users: 10, traffic: Array(24).fill(1), storageGB: 0, dataOutGB: 0 }, estimate: {} }),
    /name/
  );
});
