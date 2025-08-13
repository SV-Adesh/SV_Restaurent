const mongoose = require('mongoose');

const timeSlotSchema = new mongoose.Schema({
  tableId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Table',
    required: [true, 'Table ID is required']
  },
  date: {
    type: Date,
    required: [true, 'Date is required']
  },
  startTime: {
    type: String,
    required: [true, 'Start time is required'],
    match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter a valid time in HH:MM format']
  },
  endTime: {
    type: String,
    required: [true, 'End time is required'],
    match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter a valid time in HH:MM format']
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  specialPricing: {
    type: Number,
    min: [0, 'Special pricing cannot be negative']
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  },
  maxPartySize: {
    type: Number,
    required: [true, 'Maximum party size is required'],
    min: [1, 'Party size must be at least 1']
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Creator ID is required']
  }
}, {
  timestamps: true
});

// Index for efficient queries
timeSlotSchema.index({ tableId: 1, date: 1, startTime: 1 });
timeSlotSchema.index({ date: 1, isAvailable: 1 });
timeSlotSchema.index({ isAvailable: 1, maxPartySize: 1 });

// Virtual for time slot duration
timeSlotSchema.virtual('duration').get(function() {
  const start = new Date(`2000-01-01T${this.startTime}:00`);
  const end = new Date(`2000-01-01T${this.endTime}:00`);
  const diffMs = end - start;
  const diffMins = Math.round(diffMs / 60000);
  return diffMins;
});

// Virtual for formatted date
timeSlotSchema.virtual('formattedDate').get(function() {
  return this.date.toISOString().split('T')[0];
});

// Ensure virtual fields are serialized
timeSlotSchema.set('toJSON', { virtuals: true });
timeSlotSchema.set('toObject', { virtuals: true });

// Pre-save validation
timeSlotSchema.pre('save', function(next) {
  // Ensure end time is after start time
  const start = new Date(`2000-01-01T${this.startTime}:00`);
  const end = new Date(`2000-01-01T${this.endTime}:00`);
  
  if (end <= start) {
    return next(new Error('End time must be after start time'));
  }
  
  next();
});

module.exports = mongoose.model('TimeSlot', timeSlotSchema); 