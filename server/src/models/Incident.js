const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    status: {
      type: String,
      enum: ['open', 'resolved'],
      required: true,
    },
    startedAt: {
      type: Date,
      required: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    durationMs: {
      type: Number,
      default: null,
    },
    reason: {
      type: String,
      default: null,
    },
  },
  { timestamps: false },
);

incidentSchema.index(
  { serviceId: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } },
);

module.exports = mongoose.model('Incident', incidentSchema);
