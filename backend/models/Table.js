const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema({
  tableNumber: {
    type: String,
    required: [true, 'Table number is required'],
    unique: true,
    trim: true
  },
  capacity: {
    type: Number,
    required: [true, 'Table capacity is required'],
    min: [1, 'Capacity must be at least 1'],
    max: [20, 'Capacity cannot exceed 20']
  },
  area: {
    type: String,
    enum: ['indoor', 'outdoor', 'private'],
    required: [true, 'Table area is required']
  },
  specialFeatures: [{
    type: String,
    enum: ['window-view', 'quiet-area', 'romantic', 'family-friendly', 'bar-seating', 'garden-view']
  }],
  pricePerPerson: {
    type: Number,
    default: 0,
    min: [0, 'Price cannot be negative']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  description: {
    type: String,
    trim: true,
    maxlength: [200, 'Description cannot exceed 200 characters']
  },
  location: {
    floor: {
      type: String,
      default: 'ground'
    },
    section: {
      type: String,
      trim: true
    }
  }
}, {
  timestamps: true
});

// Index for efficient queries
tableSchema.index({ area: 1, capacity: 1, isActive: 1 });
tableSchema.index({ specialFeatures: 1 });

// Virtual for table status (will be populated by reservation data)
tableSchema.virtual('status').get(function() {
  return 'available'; // This will be dynamically calculated
});

// Ensure virtual fields are serialized
tableSchema.set('toJSON', { virtuals: true });
tableSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Table', tableSchema); 