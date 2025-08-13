const express = require('express');
const { body, query, validationResult } = require('express-validator');
const TimeSlot = require('../models/TimeSlot');
const Table = require('../models/Table');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/timeslots
// @desc    Get available time slots with search and filter
// @access  Private
router.get('/', [
  protect,
  query('date').optional().isISO8601().withMessage('Invalid date format'),
  query('tableId').optional().isMongoId().withMessage('Invalid table ID'),
  query('area').optional().isIn(['indoor', 'outdoor', 'private']).withMessage('Invalid area'),
  query('partySize').optional().isInt({ min: 1 }).withMessage('Party size must be a positive integer'),
  query('startTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid start time'),
  query('endTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid end time')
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
      tableId,
      area,
      partySize,
      startTime,
      endTime
    } = req.query;

    // Build filter object
    const filter = { isAvailable: true };

    if (date) filter.date = new Date(date);
    if (tableId) filter.tableId = tableId;
    if (partySize) filter.maxPartySize = { $gte: parseInt(partySize) };

    let query = TimeSlot.find(filter)
      .populate('tableId', 'tableNumber capacity area specialFeatures pricePerPerson')
      .sort({ date: 1, startTime: 1 });

    // If filtering by area, we need to join with tables
    if (area) {
      query = query.where('tableId.area', area);
    }

    // If filtering by time range
    if (startTime && endTime) {
      query = query.where({
        startTime: { $lte: startTime },
        endTime: { $gte: endTime }
      });
    }

    const timeSlots = await query;

    res.json({
      success: true,
      data: timeSlots
    });
  } catch (error) {
    console.error('Time slots fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching time slots' });
  }
});

// @route   GET /api/timeslots/:id
// @desc    Get single time slot
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const timeSlot = await TimeSlot.findById(req.params.id)
      .populate('tableId', 'tableNumber capacity area specialFeatures pricePerPerson');
    
    if (!timeSlot) {
      return res.status(404).json({ message: 'Time slot not found' });
    }

    res.json({
      success: true,
      data: timeSlot
    });
  } catch (error) {
    console.error('Time slot fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching time slot' });
  }
});

// @route   POST /api/timeslots
// @desc    Create new time slot (staff only)
// @access  Private (Staff)
router.post('/', [
  protect,
  authorize('staff'),
  body('tableId').isMongoId().withMessage('Valid table ID is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid start time is required'),
  body('endTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time is required'),
  body('maxPartySize').isInt({ min: 1 }).withMessage('Maximum party size must be a positive integer'),
  body('specialPricing').optional().isFloat({ min: 0 }).withMessage('Special pricing must be non-negative'),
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

    const {
      tableId,
      date,
      startTime,
      endTime,
      maxPartySize,
      specialPricing,
      notes
    } = req.body;

    // Check if table exists
    const table = await Table.findById(tableId);
    if (!table) {
      return res.status(400).json({ message: 'Table not found' });
    }

    // Check if table can accommodate party size
    if (table.capacity < maxPartySize) {
      return res.status(400).json({ 
        message: 'Table cannot accommodate this party size' 
      });
    }

    // Check for conflicting time slots
    const conflictingTimeSlot = await TimeSlot.findOne({
      tableId,
      date: new Date(date),
      isAvailable: true,
      $or: [
        {
          startTime: { $lt: endTime },
          endTime: { $gt: startTime }
        }
      ]
    });

    if (conflictingTimeSlot) {
      return res.status(400).json({ 
        message: 'Time slot conflicts with existing availability' 
      });
    }

    // Create new time slot
    const timeSlot = await TimeSlot.create({
      tableId,
      date: new Date(date),
      startTime,
      endTime,
      maxPartySize,
      specialPricing,
      notes,
      createdBy: req.user._id
    });

    // Populate table reference for response
    await timeSlot.populate('tableId');

    res.status(201).json({
      success: true,
      message: 'Time slot created successfully',
      data: timeSlot
    });
  } catch (error) {
    console.error('Time slot creation error:', error);
    res.status(500).json({ message: 'Server error while creating time slot' });
  }
});

// @route   POST /api/timeslots/bulk
// @desc    Create multiple time slots (staff only)
// @access  Private (Staff)
router.post('/bulk', [
  protect,
  authorize('staff'),
  body('tableId').isMongoId().withMessage('Valid table ID is required'),
  body('dates').isArray({ min: 1 }).withMessage('At least one date is required'),
  body('startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid start time is required'),
  body('endTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time is required'),
  body('maxPartySize').isInt({ min: 1 }).withMessage('Maximum party size must be a positive integer'),
  body('specialPricing').optional().isFloat({ min: 0 }).withMessage('Special pricing must be non-negative')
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
      dates,
      startTime,
      endTime,
      maxPartySize,
      specialPricing
    } = req.body;

    // Check if table exists
    const table = await Table.findById(tableId);
    if (!table) {
      return res.status(400).json({ message: 'Table not found' });
    }

    // Check if table can accommodate party size
    if (table.capacity < maxPartySize) {
      return res.status(400).json({ 
        message: 'Table cannot accommodate this party size' 
      });
    }

    const createdTimeSlots = [];
    const bulkErrors = [];

    for (const dateStr of dates) {
      try {
        const date = new Date(dateStr);
        
        // Check for conflicting time slots
        const conflictingTimeSlot = await TimeSlot.findOne({
          tableId,
          date,
          isAvailable: true,
          $or: [
            {
              startTime: { $lt: endTime },
              endTime: { $gte: startTime }
            }
          ]
        });

        if (conflictingTimeSlot) {
          bulkErrors.push(`Conflict on ${dateStr}`);
          continue;
        }

        // Create time slot
        const timeSlot = await TimeSlot.create({
          tableId,
          date,
          startTime,
          endTime,
          maxPartySize,
          specialPricing,
          createdBy: req.user._id
        });

        createdTimeSlots.push(timeSlot);
      } catch (error) {
        bulkErrors.push(`Error creating slot for ${dateStr}: ${error.message}`);
      }
    }

    res.status(201).json({
      success: true,
      message: `Created ${createdTimeSlots.length} time slots`,
      data: createdTimeSlots,
      errors: bulkErrors.length > 0 ? bulkErrors : undefined
    });
  } catch (error) {
    console.error('Bulk time slot creation error:', error);
    res.status(500).json({ message: 'Server error while creating time slots' });
  }
});

// @route   PUT /api/timeslots/:id
// @desc    Update time slot (staff only)
// @access  Private (Staff)
router.put('/:id', [
  protect,
  authorize('staff'),
  body('startTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid start time is required'),
  body('endTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time is required'),
  body('maxPartySize').optional().isInt({ min: 1 }).withMessage('Maximum party size must be a positive integer'),
  body('specialPricing').optional().isFloat({ min: 0 }).withMessage('Special pricing must be non-negative'),
  body('notes').optional().trim().isLength({ max: 500 }).withMessage('Notes too long'),
  body('isAvailable').optional().isBoolean().withMessage('isAvailable must be a boolean')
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
      startTime,
      endTime,
      maxPartySize,
      specialPricing,
      notes,
      isAvailable
    } = req.body;

    const updateFields = {};
    if (startTime !== undefined) updateFields.startTime = startTime;
    if (endTime !== undefined) updateFields.endTime = endTime;
    if (maxPartySize !== undefined) updateFields.maxPartySize = maxPartySize;
    if (specialPricing !== undefined) updateFields.specialPricing = specialPricing;
    if (notes !== undefined) updateFields.notes = notes;
    if (isAvailable !== undefined) updateFields.isAvailable = isAvailable;

    // Update time slot
    const timeSlot = await TimeSlot.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).populate('tableId');

    if (!timeSlot) {
      return res.status(404).json({ message: 'Time slot not found' });
    }

    res.json({
      success: true,
      message: 'Time slot updated successfully',
      data: timeSlot
    });
  } catch (error) {
    console.error('Time slot update error:', error);
    res.status(500).json({ message: 'Server error while updating time slot' });
  }
});

// @route   DELETE /api/timeslots/:id
// @desc    Delete time slot (staff only)
// @access  Private (Staff)
router.delete('/:id', protect, authorize('staff'), async (req, res) => {
  try {
    const timeSlot = await TimeSlot.findById(req.params.id);
    
    if (!timeSlot) {
      return res.status(404).json({ message: 'Time slot not found' });
    }

    // Check if time slot has active reservations
    const Reservation = require('../models/Reservation');
    const activeReservation = await Reservation.findOne({ 
      timeSlotId: timeSlot._id,
      status: { $in: ['pending', 'confirmed'] }
    });

    if (activeReservation) {
      return res.status(400).json({ 
        message: 'Cannot delete time slot with active reservations' 
      });
    }

    await TimeSlot.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Time slot deleted successfully'
    });
  } catch (error) {
    console.error('Time slot deletion error:', error);
    res.status(500).json({ message: 'Server error while deleting time slot' });
  }
});

module.exports = router; 