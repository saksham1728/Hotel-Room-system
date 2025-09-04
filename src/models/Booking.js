const mongoose = require('mongoose');
const validator = require('validator');

const bookingSchema = new mongoose.Schema({
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: [true, 'Room ID is required'],
    index: true
  },
  guestName: {
    type: String,
    required: [true, 'Guest name is required'],
    trim: true,
    minlength: [2, 'Guest name must be at least 2 characters'],
    maxlength: [100, 'Guest name cannot exceed 100 characters']
  },
  guestEmail: {
    type: String,
    required: [true, 'Guest email is required'],
    trim: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email'],
    index: true
  },
  guestPhone: {
    type: String,
    trim: true,
    validate: {
      validator: function(phone) {
        // Allow empty phone or validate format
        return !phone || /^[\+]?[1-9][\d]{0,15}$/.test(phone.replace(/[\s\-\(\)]/g, ''));
      },
      message: 'Please provide a valid phone number'
    }
  },
  checkInDate: {
    type: Date,
    required: [true, 'Check-in date is required'],
    index: true
  },
  checkOutDate: {
    type: Date,
    required: [true, 'Check-out date is required'],
    index: true,
    validate: {
      validator: function(date) {
        // Check-out date should be after check-in date
        return date > this.checkInDate;
      },
      message: 'Check-out date must be after check-in date'
    }
  },
  totalPrice: {
    type: Number,
    required: [true, 'Total price is required'],
    min: [0, 'Total price cannot be negative']
  },
  numberOfGuests: {
    type: Number,
    required: true,
    min: [1, 'Number of guests must be at least 1'],
    max: [10, 'Number of guests cannot exceed 10'],
    default: 1
  },
  status: {
    type: String,
    enum: {
      values: ['confirmed', 'cancelled', 'completed', 'no-show'],
      message: 'Status must be confirmed, cancelled, completed, or no-show'
    },
    default: 'confirmed'
  },
  specialRequests: {
    type: String,
    trim: true,
    maxlength: [500, 'Special requests cannot exceed 500 characters']
  },
  bookingReference: {
    type: String,
    unique: true,
    index: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound indexes for efficient queries
bookingSchema.index({ roomId: 1, checkInDate: 1, checkOutDate: 1 });
bookingSchema.index({ guestEmail: 1, createdAt: -1 });
bookingSchema.index({ checkInDate: 1, checkOutDate: 1 });
bookingSchema.index({ status: 1, checkInDate: 1 });

// Virtual for room details
bookingSchema.virtual('room', {
  ref: 'Room',
  localField: 'roomId',
  foreignField: '_id',
  justOne: true
});

// Virtual for booking duration in days
bookingSchema.virtual('durationDays').get(function() {
  const diffTime = Math.abs(this.checkOutDate - this.checkInDate);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Pre-save middleware to generate booking reference
bookingSchema.pre('save', function(next) {
  if (this.isNew && !this.bookingReference) {
    // Generate booking reference: BK + timestamp + random 4 digits
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(1000 + Math.random() * 9000);
    this.bookingReference = `BK${timestamp}${random}`;
  }
  next();
});

// Instance method to check if booking is active
bookingSchema.methods.isActive = function() {
  return this.status === 'confirmed' && this.checkOutDate > new Date();
};

// Instance method to check if booking can be cancelled
bookingSchema.methods.canBeCancelled = function() {
  if (this.status !== 'confirmed') {
    return false;
  }
  
  // Allow cancellation up to 24 hours before check-in
  const now = new Date();
  const checkInMinus24Hours = new Date(this.checkInDate);
  checkInMinus24Hours.setHours(checkInMinus24Hours.getHours() - 24);
  
  return now < checkInMinus24Hours;
};

// Instance method to cancel booking
bookingSchema.methods.cancel = function() {
  if (!this.canBeCancelled()) {
    throw new Error('Booking cannot be cancelled at this time');
  }
  
  this.status = 'cancelled';
  return this.save();
};

// Instance method to get booking summary
bookingSchema.methods.getSummary = function() {
  return {
    id: this._id,
    bookingReference: this.bookingReference,
    guestName: this.guestName,
    guestEmail: this.guestEmail,
    checkInDate: this.checkInDate,
    checkOutDate: this.checkOutDate,
    durationDays: this.durationDays,
    totalPrice: this.totalPrice,
    status: this.status
  };
};

// Static method to check for overlapping bookings
bookingSchema.statics.checkOverlappingBookings = function(roomId, checkInDate, checkOutDate, excludeBookingId = null) {
  const query = {
    roomId: roomId,
    status: 'confirmed',
    $or: [
      {
        // New booking starts before existing ends and ends after existing starts
        checkInDate: { $lt: checkOutDate },
        checkOutDate: { $gt: checkInDate }
      }
    ]
  };

  // Exclude current booking if updating
  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  return this.find(query);
};

// Static method to get bookings by user
bookingSchema.statics.getBookingsByUser = function(guestEmail, options = {}) {
  const { status, limit = 10, skip = 0, sortBy = 'createdAt', sortOrder = -1 } = options;
  
  const query = { guestEmail: guestEmail };
  
  if (status) {
    query.status = status;
  }

  return this.find(query)
    .populate('room', 'roomNumber roomType price')
    .populate({
      path: 'room',
      populate: {
        path: 'hotelId',
        select: 'name city address'
      }
    })
    .sort({ [sortBy]: sortOrder })
    .limit(parseInt(limit))
    .skip(parseInt(skip));
};

// Static method to get bookings by room
bookingSchema.statics.getBookingsByRoom = function(roomId, options = {}) {
  const { status, startDate, endDate, limit = 50, skip = 0 } = options;
  
  const query = { roomId: roomId };
  
  if (status) {
    query.status = status;
  }
  
  if (startDate || endDate) {
    query.$or = [];
    
    if (startDate && endDate) {
      query.$or.push({
        checkInDate: { $gte: startDate, $lte: endDate }
      });
      query.$or.push({
        checkOutDate: { $gte: startDate, $lte: endDate }
      });
    } else if (startDate) {
      query.checkOutDate = { $gte: startDate };
    } else if (endDate) {
      query.checkInDate = { $lte: endDate };
    }
  }

  return this.find(query)
    .select('guestName guestEmail checkInDate checkOutDate totalPrice status bookingReference')
    .sort({ checkInDate: 1 })
    .limit(parseInt(limit))
    .skip(parseInt(skip));
};

// Static method to calculate total price
bookingSchema.statics.calculateTotalPrice = function(pricePerNight, checkInDate, checkOutDate) {
  const diffTime = Math.abs(checkOutDate - checkInDate);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return pricePerNight * diffDays;
};

const Booking = mongoose.model('Booking', bookingSchema);

module.exports = Booking;