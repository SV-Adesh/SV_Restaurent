const express = require('express');
const { body, query, validationResult } = require('express-validator');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/users
// @desc    Get users (staff only)
// @access  Private (Staff)
router.get('/', [
  protect,
  authorize('staff'),
  query('role').optional().isIn(['customer', 'staff']).withMessage('Invalid role'),
  query('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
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
      role,
      isActive,
      page = 1,
      limit = 10
    } = req.query;

    // Build filter object
    const filter = {};

    if (role) filter.role = role;
    if (isActive !== undefined) filter.isActive = isActive;

    const skip = (page - 1) * limit;
    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(filter);

    res.json({
      success: true,
      data: users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching users' });
  }
});

// @route   GET /api/users/:id
// @desc    Get single user
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    // Users can only view their own profile, staff can view any profile
    if (req.user.role === 'customer' && req.params.id !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this profile' });
    }

    const user = await User.findById(req.params.id).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('User fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching user' });
  }
});

// @route   PUT /api/users/:id
// @desc    Update user
// @access  Private
router.put('/:id', [
  protect,
  body('name').optional().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('phone').optional().trim(),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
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

    // Users can only update their own profile, staff can update any profile
    if (req.user.role === 'customer' && req.params.id !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this profile' });
    }

    const { name, phone, isActive } = req.body;
    const updateFields = {};

    if (name !== undefined) updateFields.name = name;
    if (phone !== undefined) updateFields.phone = phone;
    
    // Only staff can update isActive
    if (req.user.role === 'staff' && isActive !== undefined) {
      updateFields.isActive = isActive;
    }

    // Update user
    const user = await User.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      message: 'User updated successfully',
      data: user
    });
  } catch (error) {
    console.error('User update error:', error);
    res.status(500).json({ message: 'Server error while updating user' });
  }
});

// @route   PUT /api/users/:id/role
// @desc    Update user role (staff only)
// @access  Private (Staff)
router.put('/:id/role', [
  protect,
  authorize('staff'),
  body('role').isIn(['customer', 'staff']).withMessage('Role must be either customer or staff')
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

    const { role } = req.body;

    // Prevent staff from changing their own role
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot change your own role' });
    }

    // Update user role
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      message: 'User role updated successfully',
      data: user
    });
  } catch (error) {
    console.error('User role update error:', error);
    res.status(500).json({ message: 'Server error while updating user role' });
  }
});

// @route   DELETE /api/users/:id
// @desc    Delete user (staff only)
// @access  Private (Staff)
router.delete('/:id', protect, authorize('staff'), async (req, res) => {
  try {
    // Prevent staff from deleting themselves
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }

    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if user has active reservations
    const Reservation = require('../models/Reservation');
    const activeReservations = await Reservation.find({ 
      userId: user._id,
      status: { $in: ['pending', 'confirmed'] }
    });

    if (activeReservations.length > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete user with active reservations' 
      });
    }

    // Soft delete by setting isActive to false
    user.isActive = false;
    await user.save();

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('User deletion error:', error);
    res.status(500).json({ message: 'Server error while deleting user' });
  }
});

// @route   GET /api/users/:id/reservations
// @desc    Get user reservations
// @access  Private
router.get('/:id/reservations', [
  protect,
  query('status').optional().isIn(['pending', 'confirmed', 'cancelled', 'completed', 'no-show']).withMessage('Invalid status'),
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

    // Users can only view their own reservations, staff can view any user's reservations
    if (req.user.role === 'customer' && req.params.id !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view these reservations' });
    }

    const { status, page = 1, limit = 10 } = req.query;

    // Build filter object
    const filter = { userId: req.params.id };
    if (status) filter.status = status;

    const skip = (page - 1) * limit;
    const reservations = await require('../models/Reservation').find(filter)
      .populate('tableId', 'tableNumber area capacity')
      .populate('timeSlotId', 'startTime endTime')
      .sort({ date: -1, startTime: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await require('../models/Reservation').countDocuments(filter);

    res.json({
      success: true,
      data: reservations,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('User reservations fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching user reservations' });
  }
});

// @route   GET /api/users/:id/reviews
// @desc    Get user reviews
// @access  Private
router.get('/:id/reviews', [
  protect,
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

    // Users can only view their own reviews, staff can view any user's reviews
    if (req.user.role === 'customer' && req.params.id !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view these reviews' });
    }

    const { page = 1, limit = 10 } = req.query;

    const skip = (page - 1) * limit;
    const reviews = await require('../models/Review').find({ userId: req.params.id })
      .populate('tableId', 'tableNumber area')
      .populate('reservationId', 'date startTime')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await require('../models/Review').countDocuments({ userId: req.params.id });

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
    console.error('User reviews fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching user reviews' });
  }
});

module.exports = router; 