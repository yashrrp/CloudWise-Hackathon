'use strict';

const mongoose = require('mongoose');

/**
 * Saved scenarios collection in MongoDB Atlas (free M0 tier).
 * One document holds the workload, the recomputed cost breakdown and the
 * optional 24-hour simulation result. The workload is the source of truth:
 * the server always recomputes `estimate` and `simulation` from it.
 */
const scenarioSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
    workload: {
      users: { type: Number, required: true, min: 0, max: 10000000 },
      traffic: {
        type: [Number],
        required: true,
        validate: {
          validator: (values) =>
            Array.isArray(values) &&
            values.length === 24 &&
            values.every((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0),
          message: 'traffic must contain exactly 24 non-negative numbers',
        },
      },
      template: { type: String, default: 'custom', trim: true, maxlength: 40 },
      storageGB: { type: Number, required: true, min: 0 },
      dataOutGB: { type: Number, required: true, min: 0 },
      needsOsControl: { type: Boolean, default: false },
      dataOnCampus: { type: Boolean, default: false },
    },
    estimate: { type: mongoose.Schema.Types.Mixed, required: true },
    simulation: { type: mongoose.Schema.Types.Mixed, default: null },
    simulationInput: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: 'scenarios',
  }
);

scenarioSchema.index({ createdAt: -1 });

module.exports = mongoose.models.Scenario || mongoose.model('Scenario', scenarioSchema);
