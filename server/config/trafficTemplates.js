'use strict';

/**
 * Built-in 24-hour traffic templates (requests per second for hours 00:00-23:00).
 * The problem statement asks for a 24-value traffic curve "or a template such as
 * 'college ERP' or 'food delivery'". Users can also type their own 24 values.
 * Each template also carries suggested workload fields for the form.
 */

const TRAFFIC_TEMPLATES = Object.freeze([
  Object.freeze({
    id: 'college-erp',
    name: 'College ERP',
    description: 'Campus ERP for about 800 students and staff: quiet at night, busy from 09:00 to 17:00.',
    curve: Object.freeze([
      12, 8, 6, 5, 6, 10, 30, 90, 220, 340, 380, 400, 360, 330, 390, 410, 370, 290, 160, 80, 45, 28, 20, 15,
    ]),
    suggestedWorkload: Object.freeze({
      users: 800,
      storageGB: 100,
      dataOutGB: 50,
    }),
  }),
  Object.freeze({
    id: 'food-delivery',
    name: 'Food delivery',
    description: 'Order-heavy app: lunch spike near 13:00 and a bigger dinner spike from 19:00 to 21:00.',
    curve: Object.freeze([
      70, 45, 25, 12, 8, 10, 18, 40, 85, 115, 150, 230, 360, 400, 250, 150, 130, 180, 320, 470, 500, 380, 210, 110,
    ]),
    suggestedWorkload: Object.freeze({
      users: 2500,
      storageGB: 250,
      dataOutGB: 150,
    }),
  }),
]);

function getTemplate(id) {
  if (typeof id !== 'string') return null;
  const key = id.trim().toLowerCase();
  return TRAFFIC_TEMPLATES.find((template) => template.id === key) || null;
}

function getTemplateCurve(id) {
  const template = getTemplate(id);
  return template ? [...template.curve] : null;
}

module.exports = { TRAFFIC_TEMPLATES, getTemplate, getTemplateCurve };
