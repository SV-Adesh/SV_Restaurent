const express = require('express');
const { body, query, validationResult } = require('express-validator');
const Reservation = require('../models/Reservation');
const TimeSlot = require('../models/TimeSlot');
const Table = require('../models/Table');
const { protect, authorize, canModifyReservation } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/reservations
// @desc    Get reservations with search and filter
// @access  Private
router.get('/', [
  protect,
  query('date').optional().isISO8601().withMessage('Invalid date format'),
  query('partySize').optional().isInt({ min: 1 }).withMessage('Party size must be a positive integer'),
  query('area').optional().isIn(['indoor', 'outdoor', 'private']).withMessage('Invalid area'),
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

    const {
      date,
      partySize,
      area,
      status,
      page = 1,
      limit = 10
    } = req.query;

    // Build filter object
    const filter = {};

    // If customer, only show their reservations
    if (req.user.role === 'customer') {
      filter.userId = req.user._id;
    }

    if (date) filter.date = new Date(date);
    if (partySize) filter.partySize = { $gte: parseInt(partySize) };
    if (status) filter.status = status;

    // If filtering by area, we need to join with tables
    let query = Reservation.find(filter)
      .populate('tableId', 'area specialFeatures pricePerPerson')
      .populate('userId', 'name email')
      .sort({ date: -1, startTime: -1 });

    if (area) {
      query = query.where('tableId.area', area);
    }

    // Execute query with pagination
    const skip = (page - 1) * limit;
    const reservations = await query.skip(skip).limit(parseInt(limit));
    const total = await Reservation.countDocuments(filter);

    // Emit real-time update if staff is viewing
    if (req.user.role === 'staff') {
      const io = req.app.get('io');
      io.emit('reservations:updated', { count: total });
    }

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
    console.error('Reservations fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching reservations' });
  }
});

// @route   GET /api/reservations/:id
// @desc    Get single reservation
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id)
      .populate('tableId')
      .populate('userId', 'name email phone')
      .populate('timeSlotId');

    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    // Check if user can access this reservation
    if (req.user.role === 'customer' && reservation.userId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this reservation' });
    }

    res.json({
      success: true,
      data: reservation
    });
  } catch (error) {
    console.error('Reservation fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching reservation' });
  }
});

// @route   POST /api/reservations
// @desc    Create new reservation
// @access  Private
router.post('/', [
  protect,
  authorize('customer'),
  body('tableId').isMongoId().withMessage('Valid table ID is required'),
  body('timeSlotId').isMongoId().withMessage('Valid time slot ID is required'),
  body('partySize').isInt({ min: 1 }).withMessage('Party size must be a positive integer'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid start time is required'),
  body('endTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time is required'),
  body('specialRequests').optional().trim().isLength({ max: 500 }).withMessage('Special requests too long')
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
      timeSlotId,
      partySize,
      date,
      startTime,
      endTime,
      specialRequests
    } = req.body;

    // Check if time slot is still available
    const timeSlot = await TimeSlot.findById(timeSlotId);
    if (!timeSlot || !timeSlot.isAvailable) {
      return res.status(400).json({ message: 'Selected time slot is not available' });
    }

    // Check if table can accommodate party size
    const table = await Table.findById(tableId);
    if (!table || table.capacity < partySize) {
      return res.status(400).json({ message: 'Table cannot accommodate this party size' });
    }

    // Check for conflicting reservations
    const conflictingReservation = await Reservation.findOne({
      tableId,
      date: new Date(date),
      status: { $in: ['pending', 'confirmed'] },
      $or: [
        {
          startTime: { $lt: endTime },
          endTime: { $gt: startTime }
        }
      ]
    });

    if (conflictingReservation) {
      return res.status(400).json({ message: 'Time slot conflicts with existing reservation' });
    }

    // Create reservation
    const reservation = await Reservation.create({
      userId: req.user._id,
      tableId,
      timeSlotId,
      partySize,
      date: new Date(date),
      startTime,
      endTime,
      specialRequests,
      totalPrice: table.pricePerPerson * partySize
    });

    // Mark time slot as unavailable
    await TimeSlot.findByIdAndUpdate(timeSlotId, { isAvailable: false });

    // Emit real-time update
    const io = req.app.get('io');
    io.emit('reservation:created', { 
      reservationId: reservation._id,
      tableId: reservation.tableId 
    });

    // Populate references for response
    await reservation.populate(['tableId', 'timeSlotId']);

    res.status(201).json({
      success: true,
      message: 'Reservation created successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Reservation creation error:', error);
    res.status(500).json({ message: 'Server error while creating reservation' });
  }
});

// @route   PUT /api/reservations/:id
// @desc    Update reservation
// @access  Private
router.put('/:id', [
  protect,
  canModifyReservation,
  body('partySize').optional().isInt({ min: 1 }).withMessage('Party size must be a positive integer'),
  body('startTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid start time is required'),
  body('endTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time is required'),
  body('specialRequests').optional().trim().isLength({ max: 500 }).withMessage('Special requests too long')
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

    const { partySize, startTime, endTime, specialRequests } = req.body;
    const updateFields = {};

    if (partySize) updateFields.partySize = partySize;
    if (startTime) updateFields.startTime = startTime;
    if (endTime) updateFields.endTime = endTime;
    if (specialRequests !== undefined) updateFields.specialRequests = specialRequests;

    // Update reservation
    const reservation = await Reservation.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).populate(['tableId', 'timeSlotId']);

    // Emit real-time update
    const io = req.app.get('io');
    io.emit('reservation:updated', { 
      reservationId: reservation._id,
      tableId: reservation.tableId 
    });

    res.json({
      success: true,
      message: 'Reservation updated successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Reservation update error:', error);
    res.status(500).json({ message: 'Server error while updating reservation' });
  }
});

// @route   PUT /api/reservations/:id/status
// @desc    Update reservation status (staff only)
// @access  Private (Staff)
router.put('/:id/status', [
  protect,
  authorize('staff'),
  body('status').isIn(['pending', 'confirmed', 'cancelled', 'completed', 'no-show']).withMessage('Invalid status'),
  body('notes').optional().trim().isLength({ max: 500 }).withMessage('Notes too long')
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

    const { status, notes } = req.body;
    const updateFields = { status };

    if (notes) updateFields.notes = notes;

    // Update reservation
    const reservation = await Reservation.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).populate(['tableId', 'timeSlotId']);

    // Emit real-time update
    const io = req.app.get('io');
    io.emit('reservation:statusUpdated', { 
      reservationId: reservation._id,
      status: reservation.status,
      tableId: reservation.tableId 
    });

    res.json({
      success: true,
      message: 'Reservation status updated successfully',
      data: reservation
    });
  } catch (error) {
    console.error('Reservation status update error:', error);
    res.status(500).json({ message: 'Server error while updating reservation status' });
  }
});

// @route   DELETE /api/reservations/:id
// @desc    Cancel reservation
// @access  Private
router.delete('/:id', protect, canModifyReservation, async (req, res) => {
  try {
    const reservation = req.reservation;

    // Update reservation status to cancelled
    reservation.status = 'cancelled';
    reservation.cancelledAt = new Date();
    reservation.cancelledBy = req.user._id;
    
    await reservation.save();

    // Mark time slot as available again
    await TimeSlot.findByIdAndUpdate(reservation.timeSlotId, { isAvailable: true });

    // Emit real-time update
    const io = req.app.get('io');
    io.emit('reservation:cancelled', { 
      reservationId: reservation._id,
      tableId: reservation.tableId 
    });

    res.json({
      success: true,
      message: 'Reservation cancelled successfully'
    });
  } catch (error) {
    console.error('Reservation cancellation error:', error);
    res.status(500).json({ message: 'Server error while cancelling reservation' });
  }
});

module.exports = router; 