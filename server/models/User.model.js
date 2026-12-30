'use strict';

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 120 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'evaluator', 'admin'], default: 'student' },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: 'users',
  }
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
