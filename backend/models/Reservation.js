const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required']
  },
  tableId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Table',
    required: [true, 'Table ID is required']
  },
  timeSlotId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TimeSlot',
    required: [true, 'Time slot ID is required']
  },
  partySize: {
    type: Number,
    required: [true, 'Party size is required'],
    min: [1, 'Party size must be at least 1']
  },
  date: {
    type: Date,
    required: [true, 'Reservation date is required']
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
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed', 'no-show'],
    default: 'pending'
  },
  specialRequests: {
    type: String,
    trim: true,
    maxlength: [500, 'Special requests cannot exceed 500 characters']
  },
  totalPrice: {
    type: Number,
    min: [0, 'Total price cannot be negative']
  },
  deposit: {
    type: Number,
    min: [0, 'Deposit cannot be negative']
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  },
  confirmedAt: {
    type: Date
  },
  cancelledAt: {
    type: Date
  },
  cancelledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  cancellationReason: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
reservationSchema.index({ userId: 1, date: 1 });
reservationSchema.index({ tableId: 1, date: 1, startTime: 1 });
reservationSchema.index({ status: 1, date: 1 });
reservationSchema.index({ date: 1, startTime: 1 });

// Virtual for reservation duration
reservationSchema.virtual('duration').get(function() {
  const start = new Date(`2000-01-01T${this.startTime}:00`);
  const end = new Date(`2000-01-01T${this.endTime}:00`);
  const diffMs = end - start;
  const diffMins = Math.round(diffMs / 60000);
  return diffMins;
});

// Virtual for formatted date
reservationSchema.virtual('formattedDate').get(function() {
  return this.date.toISOString().split('T')[0];
});

// Virtual for isUpcoming
reservationSchema.virtual('isUpcoming').get(function() {
  const now = new Date();
  const reservationDateTime = new Date(this.date);
  reservationDateTime.setHours(parseInt(this.startTime.split(':')[0]));
  reservationDateTime.setMinutes(parseInt(this.startTime.split(':')[1]));
  return reservationDateTime > now && this.status === 'confirmed';
});

// Ensure virtual fields are serialized
reservationSchema.set('toJSON', { virtuals: true });
reservationSchema.set('toObject', { virtuals: true });

// Pre-save validation
reservationSchema.pre('save', function(next) {
  // Ensure end time is after start time
  const start = new Date(`2000-01-01T${this.startTime}:00`);
  const end = new Date(`2000-01-01T${this.endTime}:00`);
  
  if (end <= start) {
    return next(new Error('End time must be after start time'));
  }
  
  // Set confirmedAt when status changes to confirmed
  if (this.isModified('status') && this.status === 'confirmed' && !this.confirmedAt) {
    this.confirmedAt = new Date();
  }
  
  // Set cancelledAt when status changes to cancelled
  if (this.isModified('status') && this.status === 'cancelled' && !this.cancelledAt) {
    this.cancelledAt = new Date();
  }
  
  next();
});

module.exports = mongoose.model('Reservation', reservationSchema); 