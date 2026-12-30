'use strict';

const { validateServiceAdvisorInput, validateDeploymentAdvisorInput } = require('../services/validation');
const { recommendServiceModel } = require('../services/serviceModelAdvisor');
const { recommendDeploymentModel } = require('../services/deploymentModelAdvisor');

/** POST /api/advisor/service-model */
function serviceModel(req, res) {
  const input = validateServiceAdvisorInput(req.body);
  res.json(recommendServiceModel(input));
}

/** POST /api/advisor/deployment-model */
function deploymentModel(req, res) {
  const input = validateDeploymentAdvisorInput(req.body);
  res.json(recommendDeploymentModel(input));
}

module.exports = { serviceModel, deploymentModel };
