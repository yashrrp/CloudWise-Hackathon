'use strict';

const { execSync } = require('node:child_process');
const path = require('node:path');

let cachedCommit = null;

/**
 * Short commit hash of the running code, used by GET /health.
 * Order: COMMIT_SHA -> Render's RENDER_GIT_COMMIT -> Vercel's VERCEL_GIT_COMMIT_SHA
 * -> GITHUB_SHA -> local git HEAD. Never throws.
 */
function getCommitHash() {
  if (cachedCommit) return cachedCommit;

  const fromEnv =
    process.env.COMMIT_SHA ||
    process.env.RENDER_GIT_COMMIT ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA;

  if (fromEnv && String(fromEnv).trim()) {
    cachedCommit = String(fromEnv).trim().slice(0, 7);
    return cachedCommit;
  }

  try {
    const root = path.join(__dirname, '..', '..');
    const hash = execSync('git rev-parse --short HEAD', {
      cwd: root,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    cachedCommit = hash || 'unknown';
  } catch {
    cachedCommit = 'unknown';
  }
  return cachedCommit;
}

module.exports = { getCommitHash };
