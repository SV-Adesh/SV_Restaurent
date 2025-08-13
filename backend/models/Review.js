const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required']
  },
  reservationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Reservation',
    required: [true, 'Reservation ID is required']
  },
  tableId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Table',
    required: [true, 'Table ID is required']
  },
  rating: {
    type: Number,
    required: [true, 'Rating is required'],
    min: [1, 'Rating must be at least 1'],
    max: [5, 'Rating cannot exceed 5']
  },
  comment: {
    type: String,
    required: [true, 'Comment is required'],
    trim: true,
    minlength: [10, 'Comment must be at least 10 characters'],
    maxlength: [1000, 'Comment cannot exceed 1000 characters']
  },
  photos: [{
    filename: String,
    originalName: String,
    mimetype: String,
    size: Number,
    path: String
  }],
  categories: {
    food: {
      type: Number,
      min: [1, 'Food rating must be at least 1'],
      max: [5, 'Food rating cannot exceed 5']
    },
    service: {
      type: Number,
      min: [1, 'Service rating must be at least 1'],
      max: [5, 'Service rating cannot exceed 5']
    },
    ambiance: {
      type: Number,
      min: [1, 'Ambiance rating must be at least 1'],
      max: [5, 'Ambiance rating cannot exceed 5']
    },
    value: {
      type: Number,
      min: [1, 'Value rating must be at least 1'],
      max: [5, 'Value rating cannot exceed 5']
    }
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  helpfulCount: {
    type: Number,
    default: 0
  },
  reported: {
    type: Boolean,
    default: false
  },
  reportReason: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
reviewSchema.index({ userId: 1, reservationId: 1 });
reviewSchema.index({ tableId: 1, createdAt: -1 });
reviewSchema.index({ rating: 1, createdAt: -1 });
reviewSchema.index({ isVerified: 1, rating: 1 });

// Virtual for average category rating
reviewSchema.virtual('averageCategoryRating').get(function() {
  if (!this.categories) return this.rating;
  
  const categoryRatings = Object.values(this.categories).filter(rating => rating);
  if (categoryRatings.length === 0) return this.rating;
  
  const sum = categoryRatings.reduce((acc, rating) => acc + rating, 0);
  return Math.round((sum / categoryRatings.length) * 10) / 10;
});

// Virtual for review age
reviewSchema.virtual('ageInDays').get(function() {
  const now = new Date();
  const diffTime = Math.abs(now - this.createdAt);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
});

// Ensure virtual fields are serialized
reviewSchema.set('toJSON', { virtuals: true });
reviewSchema.set('toObject', { virtuals: true });

// Pre-save validation
reviewSchema.pre('save', function(next) {
  // Ensure at least one category rating is provided
  if (this.categories) {
    const hasCategoryRating = Object.values(this.categories).some(rating => rating);
    if (!hasCategoryRating) {
      return next(new Error('At least one category rating must be provided'));
    }
  }
  
  next();
});

// Static method to get average rating for a table
reviewSchema.statics.getAverageRating = async function(tableId) {
  const result = await this.aggregate([
    { $match: { tableId: new mongoose.Types.ObjectId(tableId), isVerified: true } },
    { $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  
  return result.length > 0 ? {
    averageRating: Math.round(result[0].avgRating * 10) / 10,
    totalReviews: result[0].count
  } : { averageRating: 0, totalReviews: 0 };
};

module.exports = mongoose.model('Review', reviewSchema); 