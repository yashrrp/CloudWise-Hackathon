'use strict';

const { validateSimulationInput } = require('../services/validation');
const { simulateScaling } = require('../services/scalingEngine');

/** POST /api/scaling/simulate */
function simulate(req, res) {
  const input = validateSimulationInput(req.body);
  const result = simulateScaling(input);
  res.json(result);
}

module.exports = { simulate };
