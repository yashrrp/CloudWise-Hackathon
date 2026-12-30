'use strict';

/**
 * User repository.
 * Mirrors scenarioRepository: uses MongoDB when connected and falls back to an
 * in-memory Map for local development without MONGODB_URI. Built-in demo and
 * evaluator accounts are handled statelessly in authService.js.
 */

const crypto = require('node:crypto');
const User = require('./User.model');
const { isMongoConnected } = require('../config/db');

const memoryUsers = new Map();

function newId() {
  return crypto.randomBytes(12).toString('hex');
}

function toPublicUser(doc) {
  if (!doc) return null;
  const source = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = source.id ? String(source.id) : String(source._id);
  return {
    id,
    name: source.name,
    email: source.email,
    role: source.role || 'student',
    passwordHash: source.passwordHash,
    createdAt: source.createdAt,
  };
}

async function findUserByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;
  if (isMongoConnected()) {
    const doc = await User.findOne({ email: normalized }).lean();
    return toPublicUser(doc);
  }
  const record = memoryUsers.get(normalized);
  return record ? toPublicUser(record) : null;
}

async function createUser({ name, email, passwordHash, role = 'student' }) {
  const normalized = String(email || '').trim().toLowerCase();
  const payload = {
    name: String(name || '').trim(),
    email: normalized,
    passwordHash,
    role,
  };
  if (isMongoConnected()) {
    const doc = await User.create(payload);
    return toPublicUser(doc);
  }
  const now = new Date();
  const record = { id: newId(), ...payload, createdAt: now, updatedAt: now };
  memoryUsers.set(normalized, record);
  return toPublicUser(record);
}

module.exports = { findUserByEmail, createUser };
