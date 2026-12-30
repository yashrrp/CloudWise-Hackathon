'use strict';

const { validateParserInput } = require('../services/validation');
const { parseWorkloadDescription } = require('../services/workloadParser');

/**
 * POST /api/workload/parse
 * Rule-based plain-English parser (no external AI service). It fills the
 * workload form from a short description; the user reviews the values before
 * calculating.
 */
function parse(req, res) {
  const text = validateParserInput(req.body);
  res.json(parseWorkloadDescription(text));
}

module.exports = { parse };
