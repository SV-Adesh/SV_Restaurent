const express = require('express');
const { body, query, validationResult } = require('express-validator');
const Review = require('../models/Review');
const Reservation = require('../models/Reservation');
const { protect, authorize, authorizeOwnerOrStaff } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/reviews
// @desc    Get reviews with search and filter
// @access  Private
router.get('/', [
  protect,
  query('tableId').optional().isMongoId().withMessage('Invalid table ID'),
  query('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const {
      tableId,
      rating,
      page = 1,
      limit = 10
    } = req.query;

    // Build filter object
    const filter = { isVerified: true };

    if (tableId) filter.tableId = tableId;
    if (rating) filter.rating = parseInt(rating);

    // If customer, only show their reviews
    if (req.user.role === 'customer') {
      filter.userId = req.user._id;
    }

    const skip = (page - 1) * limit;
    const reviews = await Review.find(filter)
      .populate('userId', 'name')
      .populate('tableId', 'tableNumber area')
      .populate('reservationId', 'date startTime')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Review.countDocuments(filter);

    res.json({
      success: true,
      data: reviews,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Reviews fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching reviews' });
  }
});

// @route   GET /api/reviews/:id
// @desc    Get single review
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const review = await Review.findById(req.params.id)
      .populate('userId', 'name')
      .populate('tableId', 'tableNumber area')
      .populate('reservationId', 'date startTime');
    
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    // Check if user can access this review
    if (req.user.role === 'customer' && review.userId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this review' });
    }

    res.json({
      success: true,
      data: review
    });
  } catch (error) {
    console.error('Review fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching review' });
  }
});

// @route   POST /api/reviews
// @desc    Create new review
// @access  Private (Customer)
router.post('/', [
  protect,
  authorize('customer'),
  body('reservationId').isMongoId().withMessage('Valid reservation ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').trim().isLength({ min: 10, max: 1000 }).withMessage('Comment must be between 10 and 1000 characters'),
  body('categories.food').optional().isInt({ min: 1, max: 5 }).withMessage('Food rating must be between 1 and 5'),
  body('categories.service').optional().isInt({ min: 1, max: 5 }).withMessage('Service rating must be between 1 and 5'),
  body('categories.ambiance').optional().isInt({ min: 1, max: 5 }).withMessage('Ambiance rating must be between 1 and 5'),
  body('categories.value').optional().isInt({ min: 1, max: 5 }).withMessage('Value rating must be between 1 and 5')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const {
      reservationId,
      rating,
      comment,
      categories
    } = req.body;

    // Check if reservation exists and belongs to user
    const reservation = await Reservation.findById(reservationId);
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    if (reservation.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to review this reservation' });
    }

    // Check if reservation is completed
    if (reservation.status !== 'completed') {
      return res.status(400).json({ message: 'Can only review completed reservations' });
    }

    // Check if user already reviewed this reservation
    const existingReview = await Review.findOne({ reservationId });
    if (existingReview) {
      return res.status(400).json({ message: 'You have already reviewed this reservation' });
    }

    // Create new review
    const review = await Review.create({
      userId: req.user._id,
      reservationId,
      tableId: reservation.tableId,
      rating,
      comment,
      categories
    });

    // Populate references for response
    await review.populate(['userId', 'tableId', 'reservationId']);

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      data: review
    });
  } catch (error) {
    console.error('Review creation error:', error);
    res.status(500).json({ message: 'Server error while creating review' });
  }
});

// @route   PUT /api/reviews/:id
// @desc    Update review
// @access  Private
router.put('/:id', [
  protect,
  authorizeOwnerOrStaff('userId'),
  body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().trim().isLength({ min: 10, max: 1000 }).withMessage('Comment must be between 10 and 1000 characters'),
  body('categories.food').optional().isInt({ min: 1, max: 5 }).withMessage('Food rating must be between 1 and 5'),
  body('categories.service').optional().isInt({ min: 1, max: 5 }).withMessage('Service rating must be between 1 and 5'),
  body('categories.ambiance').optional().isInt({ min: 1, max: 5 }).withMessage('Ambiance rating must be between 1 and 5'),
  body('categories.value').optional().isInt({ min: 1, max: 5 }).withMessage('Value rating must be between 1 and 5')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const {
      rating,
      comment,
      categories
    } = req.body;

    const updateFields = {};
    if (rating !== undefined) updateFields.rating = rating;
    if (comment !== undefined) updateFields.comment = comment;
    if (categories !== undefined) updateFields.categories = categories;

    // Update review
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).populate(['userId', 'tableId', 'reservationId']);

    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    res.json({
      success: true,
      message: 'Review updated successfully',
      data: review
    });
  } catch (error) {
    console.error('Review update error:', error);
    res.status(500).json({ message: 'Server error while updating review' });
  }
});

// @route   PUT /api/reviews/:id/verify
// @desc    Verify review (staff only)
// @access  Private (Staff)
router.put('/:id/verify', [
  protect,
  authorize('staff'),
  body('isVerified').isBoolean().withMessage('isVerified must be a boolean')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { isVerified } = req.body;

    // Update review
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { isVerified },
      { new: true, runValidators: true }
    ).populate(['userId', 'tableId', 'reservationId']);

    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    res.json({
      success: true,
      message: `Review ${isVerified ? 'verified' : 'unverified'} successfully`,
      data: review
    });
  } catch (error) {
    console.error('Review verification error:', error);
    res.status(500).json({ message: 'Server error while updating review verification' });
  }
});

// @route   PUT /api/reviews/:id/report
// @desc    Report review
// @access  Private
router.put('/:id/report', [
  protect,
  body('reason').trim().isLength({ min: 10, max: 500 }).withMessage('Report reason must be between 10 and 500 characters')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: errors.array() 
      });
    }

    const { reason } = req.body;

    // Update review
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { 
        reported: true, 
        reportReason: reason 
      },
      { new: true, runValidators: true }
    );

    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    res.json({
      success: true,
      message: 'Review reported successfully'
    });
  } catch (error) {
    console.error('Review report error:', error);
    res.status(500).json({ message: 'Server error while reporting review' });
  }
});

// @route   DELETE /api/reviews/:id
// @desc    Delete review
// @access  Private
router.delete('/:id', protect, authorizeOwnerOrStaff('userId'), async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    await Review.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    console.error('Review deletion error:', error);
    res.status(500).json({ message: 'Server error while deleting review' });
  }
});

// @route   GET /api/reviews/table/:tableId/stats
// @desc    Get review statistics for a table
// @access  Private
router.get('/table/:tableId/stats', protect, async (req, res) => {
  try {
    const { tableId } = req.params;

    // Get average rating and total reviews
    const stats = await Review.getAverageRating(tableId);

    // Get rating distribution
    const ratingDistribution = await Review.aggregate([
      { $match: { tableId: new require('mongoose').Types.ObjectId(tableId), isVerified: true } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    // Get category averages
    const categoryAverages = await Review.aggregate([
      { $match: { tableId: new require('mongoose').Types.ObjectId(tableId), isVerified: true } },
      { $group: { 
        _id: null, 
        avgFood: { $avg: '$categories.food' },
        avgService: { $avg: '$categories.service' },
        avgAmbiance: { $avg: '$categories.ambiance' },
        avgValue: { $avg: '$categories.value' }
      }}
    ]);

    res.json({
      success: true,
      data: {
        ...stats,
        ratingDistribution,
        categoryAverages: categoryAverages[0] || {}
      }
    });
  } catch (error) {
    console.error('Review stats error:', error);
    res.status(500).json({ message: 'Server error while fetching review statistics' });
  }
});

module.exports = router; 