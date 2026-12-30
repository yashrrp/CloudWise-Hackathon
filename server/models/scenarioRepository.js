'use strict';

/**
 * Scenario repository.
 *
 * Uses MongoDB Atlas when connected. If MONGODB_URI is missing or unreachable,
 * a small in-memory fallback keeps the API usable and /health reports
 * "memory-fallback". Ids are 24-character hex strings in both modes, so share
 * URLs look and validate the same way.
 */

const crypto = require('node:crypto');
const Scenario = require('./Scenario.model');
const { isMongoConnected } = require('../config/db');

const memoryStore = new Map();

function newId() {
  return crypto.randomBytes(12).toString('hex');
}

function toPublic(doc) {
  if (!doc) return null;
  const source = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = source.id ? String(source.id) : String(source._id);
  const { _id, id: _ignored, ...rest } = source;
  return { id, ...rest };
}

async function createScenario({ name, notes, workload, estimate, simulation, simulationInput }) {
  const payload = {
    name,
    notes: notes || '',
    workload,
    estimate,
    simulation: simulation || null,
    simulationInput: simulationInput || null,
  };

  if (isMongoConnected()) {
    const doc = await Scenario.create(payload);
    return toPublic(doc);
  }

  const now = new Date();
  const record = { id: newId(), ...payload, createdAt: now, updatedAt: now };
  memoryStore.set(record.id, record);
  return toPublic(record);
}

async function listScenarios({ limit = 50, search = '' } = {}) {
  const safeLimit = Math.max(1, Math.min(100, Number.isInteger(limit) ? limit : 50));
  const needle = typeof search === 'string' ? search.trim() : '';

  if (isMongoConnected()) {
    const filter = {};
    if (needle) {
      const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { notes: regex }];
    }
    const [total, docs] = await Promise.all([
      Scenario.countDocuments(filter),
      Scenario.find(filter).sort({ createdAt: -1 }).limit(safeLimit).lean(),
    ]);
    return { total, items: docs.map(toPublic) };
  }

  let items = [...memoryStore.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (needle) {
    const lower = needle.toLowerCase();
    items = items.filter(
      (item) => item.name.toLowerCase().includes(lower) || (item.notes || '').toLowerCase().includes(lower)
    );
  }
  return { total: items.length, items: items.slice(0, safeLimit).map(toPublic) };
}

async function findScenarioById(id) {
  if (!id) return null;
  if (isMongoConnected()) {
    try {
      const doc = await Scenario.findById(id).lean();
      return toPublic(doc);
    } catch (error) {
      if (error && error.name === 'CastError') return null;
      throw error;
    }
  }
  const record = memoryStore.get(String(id));
  return record ? toPublic(record) : null;
}

async function deleteScenarioById(id) {
  if (!id) return false;
  if (isMongoConnected()) {
    try {
      const result = await Scenario.findByIdAndDelete(id);
      return Boolean(result);
    } catch (error) {
      if (error && error.name === 'CastError') return false;
      throw error;
    }
  }
  return memoryStore.delete(String(id));
}

module.exports = {
  createScenario,
  listScenarios,
  findScenarioById,
  deleteScenarioById,
};
