'use strict';

const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = require('./app');
const { connectDatabase, disconnectDatabase } = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await connectDatabase();

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] CloudWise API listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });

  const shutdown = (signal) => {
    console.log(`[server] ${signal} received. Closing server.`);
    server.close(() => {
      disconnectDatabase()
        .catch(() => {})
        .finally(() => process.exit(0));
    });
    // Do not hang forever if a connection stays open.
    setTimeout(() => process.exit(1), 8000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('[server] Failed to start:', error.message);
  process.exit(1);
});
