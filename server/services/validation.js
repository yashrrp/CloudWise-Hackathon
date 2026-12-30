'use strict';

/**
 * Server-side validation and normalisation for every API input.
 * Invalid input throws ApiError(400) with a list of { field, message } details.
 */

const { LIMITS, RATE_CARD, SIMULATION_DEFAULTS, SCALABLE_INSTANCE_TYPES } = require('../config/cloudwise.config');
const { getTemplate } = require('../config/trafficTemplates');
const { ApiError } = require('../middleware/errorHandler');

const LEVELS = ['low', 'medium', 'high'];
const SERVICE_APP_TYPES = [
  'web-app',
  'mobile-backend',
  'erp-crm',
  'internal-tool',
  'data-analytics',
  'ml-ai',
  'website',
  'custom-legacy',
  'other',
];
const SERVICE_MAINTENANCE = ['provider', 'shared', 'customer'];
const SERVICE_INFRA_PREFS = ['servers', 'code', 'ready-app', 'no-preference'];
const DEPLOYMENT_COMPLIANCE = ['none', 'standard', 'strict'];
const DEPLOYMENT_ORG = ['single-org', 'shared-similar-orgs', 'campus-only', 'public-reach'];
const INSTANCE_TYPE_ALIASES = {
  small: 'iaas-small',
  medium: 'iaas-medium',
  large: 'iaas-large',
  'iaas-small': 'iaas-small',
  'iaas-medium': 'iaas-medium',
  'iaas-large': 'iaas-large',
  paas: 'paas',
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function pick(object, keys) {
  for (const key of keys) {
    if (object[key] !== undefined) return object[key];
  }
  return undefined;
}

function fail(details) {
  const first = details[0];
  throw new ApiError(400, first ? first.message : 'Invalid request body.', details);
}

function isValidScenarioId(id) {
  return typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
}

// ---------------------------------------------------------------------------
// Traffic
// ---------------------------------------------------------------------------
function normalizeTrafficInput(body, details) {
  const rawTraffic = pick(body, ['traffic', 'trafficCurve', 'curve', 'hourlyTraffic', 'requestsPerSecond', 'rps']);
  const rawTemplate = pick(body, ['template', 'trafficTemplate', 'templateId', 'curveTemplate']);

  if (rawTraffic !== undefined) {
    if (!Array.isArray(rawTraffic) || rawTraffic.length !== LIMITS.trafficHours) {
      details.push({
        field: 'traffic',
        message: `traffic must be an array of exactly ${LIMITS.trafficHours} hourly requests-per-second values.`,
      });
      return { traffic: null, template: 'custom' };
    }
    let valid = true;
    rawTraffic.forEach((value, index) => {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > LIMITS.maxTrafficRps) {
        valid = false;
        if (details.length < 4) {
          details.push({
            field: `traffic[${index}]`,
            message: `traffic[${index}] must be a number from 0 to ${LIMITS.maxTrafficRps}.`,
          });
        }
      }
    });
    if (!valid) return { traffic: null, template: 'custom' };

    let template = 'custom';
    if (typeof rawTemplate === 'string') {
      const found = getTemplate(rawTemplate);
      if (found) template = found.id;
    }
    return { traffic: [...rawTraffic], template };
  }

  if (rawTemplate !== undefined) {
    const found = typeof rawTemplate === 'string' ? getTemplate(rawTemplate) : null;
    if (!found) {
      details.push({
        field: 'template',
        message: `Unknown template "${String(rawTemplate)}". Use college-erp, food-delivery, or send a 24-value traffic array.`,
      });
      return { traffic: null, template: 'custom' };
    }
    return { traffic: [...found.curve], template: found.id };
  }

  details.push({
    field: 'traffic',
    message: 'Provide traffic as 24 hourly requests-per-second values, or a template: college-erp or food-delivery.',
  });
  return { traffic: null, template: 'custom' };
}

function readBoolean(body, keys, field, details) {
  const raw = pick(body, keys);
  if (raw === undefined) return false;
  if (typeof raw !== 'boolean') {
    details.push({ field, message: `${field} must be true or false.` });
    return false;
  }
  return raw;
}

// ---------------------------------------------------------------------------
// Workload (used by POST /api/estimate, POST /api/cost/calculate, POST /api/reports)
// ---------------------------------------------------------------------------
function normalizeWorkload(body) {
  if (!isPlainObject(body)) {
    fail([{ field: 'body', message: 'Request body must be a JSON object.' }]);
  }
  const details = [];
  const { traffic, template } = normalizeTrafficInput(body, details);

  let users = 0;
  const rawUsers = pick(body, ['users']);
  if (rawUsers !== undefined) {
    if (
      typeof rawUsers !== 'number' ||
      !Number.isFinite(rawUsers) ||
      !Number.isInteger(rawUsers) ||
      rawUsers < 0 ||
      rawUsers > LIMITS.maxUsers
    ) {
      details.push({ field: 'users', message: `users must be a whole number from 0 to ${LIMITS.maxUsers}.` });
    } else {
      users = rawUsers;
    }
  }

  let storageGB = 0;
  const rawStorage = pick(body, ['storageGB', 'storage', 'storageGb']);
  if (rawStorage !== undefined) {
    if (
      typeof rawStorage !== 'number' ||
      !Number.isFinite(rawStorage) ||
      rawStorage < 0 ||
      rawStorage > LIMITS.maxStorageGB
    ) {
      details.push({ field: 'storageGB', message: `storageGB must be a number from 0 to ${LIMITS.maxStorageGB}.` });
    } else {
      storageGB = rawStorage;
    }
  }

  let dataOutGB = 0;
  const rawDataOut = pick(body, ['dataOutGB', 'dataOut', 'transferGB', 'dataTransferGB', 'egressGB']);
  if (rawDataOut !== undefined) {
    if (
      typeof rawDataOut !== 'number' ||
      !Number.isFinite(rawDataOut) ||
      rawDataOut < 0 ||
      rawDataOut > LIMITS.maxDataOutGB
    ) {
      details.push({ field: 'dataOutGB', message: `dataOutGB must be a number from 0 to ${LIMITS.maxDataOutGB}.` });
    } else {
      dataOutGB = rawDataOut;
    }
  }

  const needsOsControl = readBoolean(
    body,
    ['needsOsControl', 'needsOSControl', 'osControl', 'requiresOsControl'],
    'needsOsControl',
    details
  );
  const dataOnCampus = readBoolean(body, ['dataOnCampus', 'onCampus', 'campusOnly', 'mustStayOnCampus'], 'dataOnCampus', details);

  if (details.length > 0) fail(details);

  return { users, traffic, template, storageGB, dataOutGB, needsOsControl, dataOnCampus };
}

// ---------------------------------------------------------------------------
// Auto-scaling simulator input
// ---------------------------------------------------------------------------
function validateSimulationInput(body, presetTraffic) {
  if (!isPlainObject(body)) {
    fail([{ field: 'body', message: 'Request body must be a JSON object.' }]);
  }
  const details = [];

  let traffic;
  let template = 'custom';
  if (Array.isArray(presetTraffic)) {
    traffic = presetTraffic;
    if (typeof body.template === 'string' && body.template.trim()) template = body.template.trim();
  } else {
    const parsed = normalizeTrafficInput(body, details);
    traffic = parsed.traffic;
    template = parsed.template;
  }

  const rawType = pick(body, ['instanceType', 'type', 'vmSize']);
  const typeKey = rawType === undefined ? SIMULATION_DEFAULTS.instanceType : typeof rawType === 'string' ? rawType.trim().toLowerCase() : '';
  const instanceType = INSTANCE_TYPE_ALIASES[typeKey];
  if (!instanceType || !SCALABLE_INSTANCE_TYPES.some((type) => type.id === instanceType)) {
    details.push({
      field: 'instanceType',
      message: 'instanceType must be one of: iaas-small, iaas-medium, iaas-large, paas.',
    });
  }

  const readInteger = (source, keys, field) => {
    const raw = pick(source, keys);
    if (raw === undefined) return undefined;
    if (typeof raw !== 'number' || !Number.isFinite(raw) || !Number.isInteger(raw)) {
      details.push({ field, message: `${field} must be a whole number.` });
      return undefined;
    }
    return raw;
  };

  let minInstances = readInteger(body, ['minInstances', 'min'], 'minInstances');
  if (minInstances === undefined) minInstances = SIMULATION_DEFAULTS.minInstances;
  if (minInstances < LIMITS.minInstancesAllowed || minInstances > LIMITS.maxInstancesAllowed) {
    details.push({
      field: 'minInstances',
      message: `minInstances must be from ${LIMITS.minInstancesAllowed} to ${LIMITS.maxInstancesAllowed} (the official minimum is 1 at every hour).`,
    });
  }

  let maxInstances = readInteger(body, ['maxInstances', 'max'], 'maxInstances');
  if (maxInstances === undefined) maxInstances = Math.max(SIMULATION_DEFAULTS.maxInstances, minInstances);
  if (maxInstances > LIMITS.maxInstancesAllowed) {
    details.push({ field: 'maxInstances', message: `maxInstances must be at most ${LIMITS.maxInstancesAllowed}.` });
  }
  if (maxInstances < minInstances) {
    details.push({ field: 'maxInstances', message: 'maxInstances must be greater than or equal to minInstances.' });
  }

  let initialInstances = readInteger(body, ['initialInstances', 'initial'], 'initialInstances');
  if (initialInstances === undefined) initialInstances = minInstances;
  if (initialInstances < minInstances) {
    details.push({ field: 'initialInstances', message: 'initialInstances must be greater than or equal to minInstances.' });
  }
  if (initialInstances > maxInstances) {
    details.push({ field: 'initialInstances', message: 'initialInstances must be less than or equal to maxInstances.' });
  }

  const policySource = isPlainObject(body.policy) ? body.policy : {};
  const readPolicyInteger = (keys, field, fallback, max) => {
    const raw = pick(policySource, keys);
    const value = raw !== undefined ? raw : pick(body, keys);
    if (value === undefined) return fallback;
    if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 0 || value > max) {
      details.push({ field, message: `${field} must be a whole number from 0 to ${max} (0 means no extra limit).` });
      return fallback;
    }
    return value;
  };
  const scaleOutStep = readPolicyInteger(['scaleOutStep'], 'scaleOutStep', 0, LIMITS.maxStepPerHour);
  const scaleInStep = readPolicyInteger(['scaleInStep'], 'scaleInStep', 0, LIMITS.maxStepPerHour);
  const cooldownHours = readPolicyInteger(['cooldownHours'], 'cooldownHours', 0, LIMITS.maxCooldownHours);

  if (details.length > 0) fail(details);

  return {
    traffic,
    template,
    instanceType,
    initialInstances,
    minInstances,
    maxInstances,
    policy: { scaleOutStep, scaleInStep, cooldownHours },
  };
}

// ---------------------------------------------------------------------------
// Advisors
// ---------------------------------------------------------------------------
function readEnum(body, field, allowed, details, label) {
  const value = body[field];
  if (typeof value !== 'string' || !allowed.includes(value)) {
    details.push({ field, message: `${label || field} must be one of: ${allowed.join(', ')}.` });
    return undefined;
  }
  return value;
}

function validateServiceAdvisorInput(body) {
  if (!isPlainObject(body)) {
    fail([{ field: 'body', message: 'Request body must be a JSON object.' }]);
  }
  const details = [];
  const appType = readEnum(body, 'appType', SERVICE_APP_TYPES, details, 'appType');
  const control = readEnum(body, 'control', LEVELS, details, 'control');
  const expertise = readEnum(body, 'expertise', LEVELS, details, 'expertise');
  const budget = readEnum(body, 'budget', LEVELS, details, 'budget');
  const maintenance = readEnum(body, 'maintenance', SERVICE_MAINTENANCE, details, 'maintenance');
  const scalability = readEnum(body, 'scalability', LEVELS, details, 'scalability');
  const customization = readEnum(body, 'customization', LEVELS, details, 'customization');
  const infraPreference = readEnum(body, 'infraPreference', SERVICE_INFRA_PREFS, details, 'infraPreference');
  const needsOsControl = readBoolean(body, ['needsOsControl'], 'needsOsControl', details);

  if (details.length > 0) fail(details);
  return { appType, control, expertise, budget, maintenance, scalability, customization, infraPreference, needsOsControl };
}

function validateDeploymentAdvisorInput(body) {
  if (!isPlainObject(body)) {
    fail([{ field: 'body', message: 'Request body must be a JSON object.' }]);
  }
  const details = [];
  const security = readEnum(body, 'security', LEVELS, details, 'security');
  const budget = readEnum(body, 'budget', LEVELS, details, 'budget');
  const dataSensitivity = readEnum(body, 'dataSensitivity', LEVELS, details, 'dataSensitivity');
  const infraControl = readEnum(body, 'infraControl', LEVELS, details, 'infraControl');
  const scalability = readEnum(body, 'scalability', LEVELS, details, 'scalability');
  const compliance = readEnum(body, 'compliance', DEPLOYMENT_COMPLIANCE, details, 'compliance');
  const orgRequirement = readEnum(body, 'orgRequirement', DEPLOYMENT_ORG, details, 'orgRequirement');
  const dataOnCampus = readBoolean(body, ['dataOnCampus'], 'dataOnCampus', details);

  if (details.length > 0) fail(details);
  return { security, budget, dataSensitivity, infraControl, scalability, compliance, orgRequirement, dataOnCampus };
}

// ---------------------------------------------------------------------------
// Saved scenario input
// ---------------------------------------------------------------------------
function validateScenarioInput(body) {
  if (!isPlainObject(body)) {
    fail([{ field: 'body', message: 'Request body must be a JSON object.' }]);
  }
  const details = [];

  const rawName = body.name;
  let name = typeof rawName === 'string' ? rawName.trim() : '';
  if (!name) {
    details.push({ field: 'name', message: 'name is required (1 to 80 characters).' });
  } else if (name.length > LIMITS.maxScenarioNameLength) {
    details.push({ field: 'name', message: `name must be at most ${LIMITS.maxScenarioNameLength} characters.` });
  }

  let notes = '';
  if (body.notes !== undefined) {
    if (typeof body.notes !== 'string') {
      details.push({ field: 'notes', message: 'notes must be a string.' });
    } else {
      notes = body.notes.trim();
      if (notes.length > LIMITS.maxNotesLength) {
        details.push({ field: 'notes', message: `notes must be at most ${LIMITS.maxNotesLength} characters.` });
      }
    }
  }

  if (!isPlainObject(body.workload)) {
    details.push({ field: 'workload', message: 'workload is required and must be an object.' });
  }
  if (details.length > 0) fail(details);

  const workload = normalizeWorkload(body.workload);

  let simulationInput = null;
  const rawSimulation = body.simulationInput !== undefined ? body.simulationInput : body.simulation;
  if (rawSimulation !== undefined && rawSimulation !== null) {
    if (!isPlainObject(rawSimulation)) {
      fail([{ field: 'simulationInput', message: 'simulationInput must be an object.' }]);
    }
    simulationInput = validateSimulationInput(rawSimulation, workload.traffic);
    simulationInput.template = workload.template;
  }

  return { name, notes, workload, simulationInput };
}

function validateParserInput(body) {
  if (!isPlainObject(body)) {
    fail([{ field: 'body', message: 'Request body must be a JSON object.' }]);
  }
  const raw = pick(body, ['text', 'description']);
  if (typeof raw !== 'string' || !raw.trim()) {
    fail([{ field: 'text', message: 'text is required: send a short plain-English workload description.' }]);
  }
  if (raw.length > LIMITS.maxParserTextLength) {
    fail([{ field: 'text', message: `text must be at most ${LIMITS.maxParserTextLength} characters.` }]);
  }
  return raw;
}

module.exports = {
  isPlainObject,
  isValidScenarioId,
  normalizeWorkload,
  normalizeTrafficInput,
  validateSimulationInput,
  validateServiceAdvisorInput,
  validateDeploymentAdvisorInput,
  validateScenarioInput,
  validateParserInput,
  RATE_CARD,
};
