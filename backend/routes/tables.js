const express = require('express');
const { body, query, validationResult } = require('express-validator');
const Table = require('../models/Table');
const TimeSlot = require('../models/TimeSlot');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/tables
// @desc    Get tables with search and filter
// @access  Private
router.get('/', [
  protect,
  query('area').optional().isIn(['indoor', 'outdoor', 'private']).withMessage('Invalid area'),
  query('capacity').optional().isInt({ min: 1 }).withMessage('Capacity must be a positive integer'),
  query('features').optional().isString().withMessage('Features must be a string'),
  query('date').optional().isISO8601().withMessage('Invalid date format'),
  query('startTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid start time'),
  query('endTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid end time'),
  query('partySize').optional().isInt({ min: 1 }).withMessage('Party size must be a positive integer')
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
      area,
      capacity,
      features,
      date,
      startTime,
      endTime,
      partySize
    } = req.query;

    // Build filter object
    const filter = { isActive: true };

    if (area) filter.area = area;
    if (capacity) filter.capacity = { $gte: parseInt(capacity) };
    if (features) {
      const featureArray = features.split(',').map(f => f.trim());
      filter.specialFeatures = { $in: featureArray };
    }

    let tables = await Table.find(filter).sort({ tableNumber: 1 });

    // If date and time are provided, filter by availability
    if (date && startTime && endTime && partySize) {
      const targetDate = new Date(date);
      const availableTables = [];

      for (const table of tables) {
        if (table.capacity >= parseInt(partySize)) {
          // Check if table has available time slots
          const availableTimeSlot = await TimeSlot.findOne({
            tableId: table._id,
            date: targetDate,
            startTime: { $lte: startTime },
            endTime: { $gte: endTime },
            isAvailable: true,
            maxPartySize: { $gte: parseInt(partySize) }
          });

          if (availableTimeSlot) {
            availableTables.push(table);
          }
        }
      }

      tables = availableTables;
    }

    res.json({
      success: true,
      data: tables
    });
  } catch (error) {
    console.error('Tables fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching tables' });
  }
});

// @route   GET /api/tables/:id
// @desc    Get single table
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const table = await Table.findById(req.params.id);
    
    if (!table) {
      return res.status(404).json({ message: 'Table not found' });
    }

    res.json({
      success: true,
      data: table
    });
  } catch (error) {
    console.error('Table fetch error:', error);
    res.status(500).json({ message: 'Server error while fetching table' });
  }
});

// @route   POST /api/tables
// @desc    Create new table (staff only)
// @access  Private (Staff)
router.post('/', [
  protect,
  authorize('staff'),
  body('tableNumber').notEmpty().withMessage('Table number is required'),
  body('capacity').isInt({ min: 1, max: 20 }).withMessage('Capacity must be between 1 and 20'),
  body('area').isIn(['indoor', 'outdoor', 'private']).withMessage('Invalid area'),
  body('pricePerPerson').optional().isFloat({ min: 0 }).withMessage('Price must be non-negative'),
  body('specialFeatures').optional().isArray().withMessage('Special features must be an array'),
  body('description').optional().trim().isLength({ max: 200 }).withMessage('Description too long')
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
      tableNumber,
      capacity,
      area,
      pricePerPerson = 0,
      specialFeatures = [],
      description
    } = req.body;

    // Check if table number already exists
    const existingTable = await Table.findOne({ tableNumber });
    if (existingTable) {
      return res.status(400).json({ message: 'Table number already exists' });
    }

    // Create new table
    const table = await Table.create({
      tableNumber,
      capacity,
      area,
      pricePerPerson,
      specialFeatures,
      description
    });

    res.status(201).json({
      success: true,
      message: 'Table created successfully',
      data: table
    });
  } catch (error) {
    console.error('Table creation error:', error);
    res.status(500).json({ message: 'Server error while creating table' });
  }
});

// @route   PUT /api/tables/:id
// @desc    Update table (staff only)
// @access  Private (Staff)
router.put('/:id', [
  protect,
  authorize('staff'),
  body('capacity').optional().isInt({ min: 1, max: 20 }).withMessage('Capacity must be between 1 and 20'),
  body('area').optional().isIn(['indoor', 'outdoor', 'private']).withMessage('Invalid area'),
  body('pricePerPerson').optional().isFloat({ min: 0 }).withMessage('Price must be non-negative'),
  body('specialFeatures').optional().isArray().withMessage('Special features must be an array'),
  body('description').optional().trim().isLength({ max: 200 }).withMessage('Description too long'),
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

    const {
      capacity,
      area,
      pricePerPerson,
      specialFeatures,
      description,
      isActive
    } = req.body;

    const updateFields = {};
    if (capacity !== undefined) updateFields.capacity = capacity;
    if (area !== undefined) updateFields.area = area;
    if (pricePerPerson !== undefined) updateFields.pricePerPerson = pricePerPerson;
    if (specialFeatures !== undefined) updateFields.specialFeatures = specialFeatures;
    if (description !== undefined) updateFields.description = description;
    if (isActive !== undefined) updateFields.isActive = isActive;

    // Update table
    const table = await Table.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    );

    if (!table) {
      return res.status(404).json({ message: 'Table not found' });
    }

    res.json({
      success: true,
      message: 'Table updated successfully',
      data: table
    });
  } catch (error) {
    console.error('Table update error:', error);
    res.status(500).json({ message: 'Server error while updating table' });
  }
});

// @route   DELETE /api/tables/:id
// @desc    Delete table (staff only)
// @access  Private (Staff)
router.delete('/:id', protect, authorize('staff'), async (req, res) => {
  try {
    const table = await Table.findById(req.params.id);
    
    if (!table) {
      return res.status(404).json({ message: 'Table not found' });
    }

    // Check if table has active reservations
    const TimeSlot = require('../models/TimeSlot');
    const activeTimeSlots = await TimeSlot.find({ 
      tableId: table._id, 
      isAvailable: false 
    });

    if (activeTimeSlots.length > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete table with active reservations' 
      });
    }

    // Soft delete by setting isActive to false
    table.isActive = false;
    await table.save();

    res.json({
      success: true,
      message: 'Table deleted successfully'
    });
  } catch (error) {
    console.error('Table deletion error:', error);
    res.status(500).json({ message: 'Server error while deleting table' });
  }
});

module.exports = router; 