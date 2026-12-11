const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      minlength: 1,
      maxlength: 60,
      trim: true,
    },
    url: {
      type: String,
      required: [true, 'url is required'],
      unique: true,
      trim: true,
    },
    intervalSeconds: {
      type: Number,
      default: 60,
      min: 30,
      max: 3600,
    },
    status: {
      type: String,
      enum: ['unknown', 'up', 'down'],
      default: 'unknown',
    },
    consecutiveFailures: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastResponseTimeMs: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Service', serviceSchema);
