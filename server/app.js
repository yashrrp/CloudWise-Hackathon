'use strict';

const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const apiRoutes = require('./routes');
const { health } = require('./controllers/metaController');
const { notFoundHandler, errorHandler, ApiError } = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
if (process.env.NODE_ENV === 'production') {
  // Render (and most hosts) sit behind a reverse proxy; trust one hop for client IPs.
  app.set('trust proxy', 1);
}
app.use(helmet());

/**
 * CORS: allow browser requests only from the origins listed in CORS_ORIGIN
 * (comma separated). Requests without an Origin header (curl, /health checks,
 * server-to-server) are always allowed. If CORS_ORIGIN is blank or "*", every
 * origin is allowed, which keeps local development simple.
 */
function getAllowedOrigins() {
  const raw = (process.env.CORS_ORIGIN || '').trim();
  if (!raw || raw === '*') return '*';
  return raw
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const allowed = getAllowedOrigins();
      if (allowed === '*') return callback(null, true);
      const normalised = String(origin).replace(/\/+$/, '');
      if (allowed.includes(normalised)) return callback(null, true);
      return callback(new ApiError(403, 'This origin is not allowed by the API CORS policy.'));
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  })
);

app.use(express.json({ limit: '100kb' }));

// GET /health (required by the problem statement) and /api/health alias.
app.get('/health', health);
app.get('/api/health', health);

// Basic abuse protection. Disabled in tests so automated tests never hit the limit.
if (process.env.NODE_ENV !== 'test') {
  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 600,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: {
        success: false,
        error: 'TooManyRequests',
        message: 'Too many requests. Please wait a few minutes and try again.',
      },
    })
  );
}

app.use('/api', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
