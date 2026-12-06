const mongoose = require('mongoose');

const webinarPhaseSchema = new mongoose.Schema({
  phaseId: {
    type: Number,
    required: true,
    unique: true
  },
  startingDate: {
    type: Date,
    required: true
  },
  endingDate: {
    type: Date,
    required: true
  },
  conductedWebinarCount: {
    type: Number,
    min: 0,
    default: null
  },
  domains: [{
    department: {
      type: String,
      required: true
    },
    domain: {
      type: String,
      required: true
    },
    plannedWebinarCount: {
      type: Number,
      required: true,
      default: 1,
      min: 1
    }
  }]
}, { timestamps: true });

const WebinarPhase = mongoose.model('WebinarPhase', webinarPhaseSchema);
module.exports = WebinarPhase;
