const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Middleware to protect routes
const protect = async (req, res, next) => {
  let token;

  // Check for token in headers
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');

      // Get user from token
      const user = await User.findById(decoded.id).select('-password');
      
      if (!user) {
        return res.status(401).json({ message: 'User not found' });
      }

      if (!user.isActive) {
        return res.status(401).json({ message: 'User account is deactivated' });
      }

      req.user = user;
      next();
    } catch (error) {
      console.error('Token verification error:', error);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
};

// Middleware to authorize specific roles
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `User role '${req.user.role}' is not authorized to access this route` 
      });
    }

    next();
  };
};

// Middleware to check if user owns the resource or is staff
const authorizeOwnerOrStaff = (resourceUserIdField = 'userId') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    // Staff can access any resource
    if (req.user.role === 'staff') {
      return next();
    }

    // Customers can only access their own resources
    const resourceUserId = req.params[resourceUserIdField] || req.body[resourceUserIdField];
    
    if (req.user._id.toString() !== resourceUserId) {
      return res.status(403).json({ 
        message: 'You can only access your own resources' 
      });
    }

    next();
  };
};

// Middleware to check if user can modify reservation
const canModifyReservation = async (req, res, next) => {
  try {
    const Reservation = require('../models/Reservation');
    const reservation = await Reservation.findById(req.params.id);
    
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    // Staff can modify any reservation
    if (req.user.role === 'staff') {
      req.reservation = reservation;
      return next();
    }

    // Customers can only modify their own reservations
    if (reservation.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        message: 'You can only modify your own reservations' 
      });
    }

    // Check if reservation can be modified (not completed or cancelled)
    if (['completed', 'cancelled'].includes(reservation.status)) {
      return res.status(400).json({ 
        message: 'Cannot modify completed or cancelled reservations' 
      });
    }

    req.reservation = reservation;
    next();
  } catch (error) {
    console.error('Reservation authorization error:', error);
    return res.status(500).json({ message: 'Server error during authorization' });
  }
};

module.exports = {
  protect,
  authorize,
  authorizeOwnerOrStaff,
  canModifyReservation
}; 