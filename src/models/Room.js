const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  hotelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hotel',
    required: [true, 'Hotel ID is required'],
    index: true
  },
  roomNumber: {
    type: String,
    required: [true, 'Room number is required'],
    trim: true,
    maxlength: [10, 'Room number cannot exceed 10 characters']
  },
  roomType: {
    type: String,
    required: [true, 'Room type is required'],
    enum: {
      values: ['Single', 'Double', 'Suite', 'Deluxe', 'Family'],
      message: 'Room type must be Single, Double, Suite, Deluxe, or Family'
    }
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative'],
    max: [100000, 'Price cannot exceed 100,000']
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  amenities: [{
    type: String,
    trim: true
  }],
  maxOccupancy: {
    type: Number,
    required: true,
    min: [1, 'Max occupancy must be at least 1'],
    max: [10, 'Max occupancy cannot exceed 10'],
    default: function() {
      // Set default based on room type
      switch(this.roomType) {
        case 'Single': return 1;
        case 'Double': return 2;
        case 'Suite': return 4;
        default: return 2;
      }
    }
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound index to ensure unique room numbers per hotel
roomSchema.index({ hotelId: 1, roomNumber: 1 }, { unique: true });

// Indexes for performance
roomSchema.index({ roomType: 1 });
roomSchema.index({ price: 1 });
roomSchema.index({ isAvailable: 1 });

// Virtual for hotel details
roomSchema.virtual('hotel', {
  ref: 'Hotel',
  localField: 'hotelId',
  foreignField: '_id',
  justOne: true
});

// Virtual for bookings
roomSchema.virtual('bookings', {
  ref: 'Booking',
  localField: '_id',
  foreignField: 'roomId'
});

// Instance method to check availability for date range
roomSchema.methods.isAvailableForDates = async function(checkInDate, checkOutDate) {
  const Booking = mongoose.model('Booking');
  
  // Check if room is generally available
  if (!this.isAvailable) {
    return false;
  }

  // Check for overlapping bookings
  const overlappingBookings = await Booking.find({
    roomId: this._id,
    status: 'confirmed',
    $or: [
      {
        // New booking starts before existing ends and ends after existing starts
        checkInDate: { $lt: checkOutDate },
        checkOutDate: { $gt: checkInDate }
      }
    ]
  });

  return overlappingBookings.length === 0;
};

// Instance method to get room summary
roomSchema.methods.getSummary = function() {
  return {
    id: this._id,
    roomNumber: this.roomNumber,
    roomType: this.roomType,
    price: this.price,
    isAvailable: this.isAvailable,
    maxOccupancy: this.maxOccupancy
  };
};

// Static method to find available rooms
roomSchema.statics.findAvailableRooms = function(hotelId, checkInDate, checkOutDate, roomType = null) {
  const query = {
    hotelId: hotelId,
    isAvailable: true
  };

  if (roomType) {
    query.roomType = roomType;
  }

  return this.find(query).populate('hotel', 'name city');
};

// Static method to get rooms by hotel with filters
roomSchema.statics.getRoomsByHotel = function(hotelId, filters = {}) {
  const query = { hotelId: hotelId };
  
  if (filters.roomType) {
    query.roomType = filters.roomType;
  }
  
  if (filters.minPrice !== undefined) {
    query.price = { ...query.price, $gte: filters.minPrice };
  }
  
  if (filters.maxPrice !== undefined) {
    query.price = { ...query.price, $lte: filters.maxPrice };
  }
  
  if (filters.isAvailable !== undefined) {
    query.isAvailable = filters.isAvailable;
  }

  return this.find(query)
    .populate('hotel', 'name city')
    .sort({ roomNumber: 1 });
};

// Pre-save middleware to update hotel room count
roomSchema.post('save', async function() {
  try {
    const Hotel = mongoose.model('Hotel');
    const hotel = await Hotel.findById(this.hotelId);
    if (hotel) {
      await hotel.updateRoomCount();
    }
  } catch (error) {
    console.error('Error updating hotel room count:', error);
  }
});

// Pre-remove middleware to update hotel room count
roomSchema.post('deleteOne', { document: true }, async function() {
  try {
    const Hotel = mongoose.model('Hotel');
    const hotel = await Hotel.findById(this.hotelId);
    if (hotel) {
      await hotel.updateRoomCount();
    }
  } catch (error) {
    console.error('Error updating hotel room count:', error);
  }
});

const Room = mongoose.model('Room', roomSchema);

module.exports = Room;