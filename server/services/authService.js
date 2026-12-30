'use strict';

/**
 * Lightweight, zero-dependency authentication service using Node's crypto module.
 * Tokens are stateless HMAC-SHA256 signed payloads so Render restarts never
 * invalidate active evaluator or user sessions.
 */

const crypto = require('node:crypto');

const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

function getAuthSecret() {
  return (process.env.AUTH_SECRET || 'cloudwise-abes-hackathon-2026-secret').trim();
}

const DEMO_USERS = Object.freeze([
  Object.freeze({
    id: 'demo-evaluator-01',
    name: 'Hackathon Evaluator',
    email: 'evaluator@abes.ac.in',
    password: process.env.EVALUATOR_PASSWORD || 'cloudwise2026',
    role: 'evaluator',
  }),
  Object.freeze({
    id: 'demo-startup-01',
    name: 'ABES Incubation Startup',
    email: 'startup@abes.ac.in',
    password: process.env.DEMO_PASSWORD || 'abes2026',
    role: 'student',
  }),
]);

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function toBase64Url(input) {
  return Buffer.from(input).toString('base64url');
}

function signToken(user) {
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = toBase64Url(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  );
  const signingInput = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', getAuthSecret()).update(signingInput).digest('base64url');
  return `${signingInput}.${signature}`;
}

function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const signingInput = `${header}.${payload}`;
  const expectedSig = crypto.createHmac('sha256', getAuthSecret()).update(signingInput).digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      id: decoded.sub,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role || 'student',
    };
  } catch {
    return null;
  }
}

function findDemoUser(email) {
  const normalized = String(email || '').trim().toLowerCase();
  return DEMO_USERS.find((user) => user.email === normalized) || null;
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role || 'student',
  };
}

module.exports = {
  DEMO_USERS,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  findDemoUser,
  sanitizeUser,
};
