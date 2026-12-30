'use strict';

const mongoose = require('mongoose');

/**
 * MongoDB connection handling.
 *
 * - If MONGODB_URI is set, the API connects to MongoDB Atlas (free M0 tier).
 * - If it is missing or unreachable, the API keeps serving every calculation
 *   and uses an in-memory store for saved scenarios. That store is clearly
 *   reported by /health and is lost on restart, so production must set
 *   MONGODB_URI.
 */

let lastError = null;
let listenersAttached = false;

function attachListeners() {
  if (listenersAttached) return;
  listenersAttached = true;
  mongoose.connection.on('connected', () => {
    lastError = null;
    console.log('[db] MongoDB connected.');
  });
  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected. Saved scenarios use the in-memory fallback until it reconnects.');
  });
  mongoose.connection.on('error', (error) => {
    lastError = error.message;
    console.error('[db] MongoDB error: ' + error.message);
  });
}

async function connectDatabase(uri = process.env.MONGODB_URI) {
  attachListeners();

  if (!uri || !String(uri).trim()) {
    console.warn('[db] MONGODB_URI is not set. Using the in-memory fallback store; saved scenarios are lost on restart.');
    return { mode: 'memory-fallback' };
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(String(uri).trim(), {
      serverSelectionTimeoutMS: 8000,
    });
    lastError = null;
    return { mode: 'mongodb-connected' };
  } catch (error) {
    lastError = error.message;
    console.error('[db] MongoDB connection failed: ' + error.message + ' Using the in-memory fallback store.');
    return { mode: 'memory-fallback' };
  }
}

function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

function getDatabaseStatus() {
  if (isMongoConnected()) return 'mongodb-connected';
  return lastError ? 'memory-fallback' : 'memory-fallback';
}

function getDatabaseError() {
  return lastError;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  isMongoConnected,
  getDatabaseStatus,
  getDatabaseError,
};
