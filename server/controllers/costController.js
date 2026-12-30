'use strict';

const { normalizeWorkload } = require('../services/validation');
const { estimateCost } = require('../services/costEngine');

/**
 * POST /api/estimate  (required by the problem statement)
 * POST /api/cost/calculate (alias)
 * Takes the workload as JSON and returns the full cost breakdown as JSON.
 */
function estimate(req, res) {
  const workload = normalizeWorkload(req.body);
  const result = estimateCost(workload);
  res.json(result);
}

module.exports = { estimate };
