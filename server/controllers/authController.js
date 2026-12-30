'use strict';

const { ApiError } = require('../middleware/errorHandler');
const { findUserByEmail, createUser } = require('../models/userRepository');
const {
  findDemoUser,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  sanitizeUser,
} = require('../services/authService');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(raw) {
  const email = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!email || email.length > 120 || !EMAIL_RE.test(email)) {
    throw new ApiError(400, 'Enter a valid email address.', [{ field: 'email', message: 'Enter a valid email address.' }]);
  }
  return email;
}

function validatePassword(raw) {
  if (typeof raw !== 'string' || raw.length < 6 || raw.length > 128) {
    throw new ApiError(400, 'Password must be 6 to 128 characters.', [
      { field: 'password', message: 'Password must be 6 to 128 characters.' },
    ]);
  }
  return raw;
}

/** POST /api/auth/login */
async function login(req, res) {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
  if (!body) throw new ApiError(400, 'Request body must be a JSON object.');

  const email = validateEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    throw new ApiError(400, 'Password is required.', [{ field: 'password', message: 'Password is required.' }]);
  }

  const demoUser = findDemoUser(email);
  if (demoUser && password === demoUser.password) {
    const user = sanitizeUser(demoUser);
    return res.json({ token: signToken(user), user });
  }

  const dbUser = await findUserByEmail(email);
  if (!dbUser || !verifyPassword(password, dbUser.passwordHash)) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const user = sanitizeUser(dbUser);
  return res.json({ token: signToken(user), user });
}

/** POST /api/auth/register */
async function register(req, res) {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
  if (!body) throw new ApiError(400, 'Request body must be a JSON object.');

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 80) {
    throw new ApiError(400, 'Name is required (1 to 80 characters).', [
      { field: 'name', message: 'Name is required (1 to 80 characters).' },
    ]);
  }

  const email = validateEmail(body.email);
  const password = validatePassword(body.password);

  if (findDemoUser(email) || (await findUserByEmail(email))) {
    throw new ApiError(409, 'An account with this email already exists.', [
      { field: 'email', message: 'An account with this email already exists.' },
    ]);
  }

  const created = await createUser({
    name,
    email,
    passwordHash: hashPassword(password),
    role: 'student',
  });
  const user = sanitizeUser(created);
  return res.status(201).json({ token: signToken(user), user });
}

/** GET /api/auth/me */
async function me(req, res) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const user = verifyToken(token);
  if (!user) {
    throw new ApiError(401, 'Session expired or invalid. Please sign in again.');
  }
  return res.json({ user });
}

module.exports = { login, register, me };
