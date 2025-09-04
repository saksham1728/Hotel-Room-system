const Room = require('../models/Room');
const Hotel = require('../models/Hotel');
const Booking = require('../models/Booking');

// @desc    Create a new room
// @route   POST /api/v1/rooms
// @access  Public
const createRoom = async (req, res) => {
  try {
    const { hotelId, roomNumber, roomType, price, amenities, maxOccupancy, description } = req.body;

    // Verify hotel exists
    const hotel = await Hotel.findById(hotelId);
    if (!hotel) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Hotel not found',
          code: 'HOTEL_NOT_FOUND'
        }
      });
    }

    // Check if room number already exists in this hotel
    const existingRoom = await Room.findOne({ hotelId, roomNumber });
    if (existingRoom) {
      return res.status(400).json({
        success: false,
        error: {
          message: `Room ${roomNumber} already exists in this hotel`,
          code: 'ROOM_EXISTS'
        }
      });
    }

    const room = await Room.create({
      hotelId,
      roomNumber,
      roomType,
      price,
      amenities,
      maxOccupancy,
      description
    });

    // Populate hotel information
    await room.populate('hotel', 'name city address');

    res.status(201).json({
      success: true,
      data: room,
      message: 'Room created successfully'
    });

  } catch (error) {
    console.error('Error creating room:', error);
    
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        error: {
          message: messages.join(', '),
          code: 'VALIDATION_ERROR'
        }
      });
    }

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid hotel ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to create room',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get rooms by hotel ID
// @route   GET /api/v1/rooms/hotel/:hotelId
// @access  Public
const getRoomsByHotel = async (req, res) => {
  try {
    const { hotelId } = req.params;
    const { roomType, minPrice, maxPrice, isAvailable, sortBy = 'roomNumber', sortOrder = 'asc' } = req.query;

    // Verify hotel exists
    const hotel = await Hotel.findById(hotelId);
    if (!hotel) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Hotel not found',
          code: 'HOTEL_NOT_FOUND'
        }
      });
    }

    // Build filter query
    const filters = { roomType, minPrice, maxPrice };
    if (isAvailable !== undefined) {
      filters.isAvailable = isAvailable === 'true';
    }

    // Get rooms with filters
    const rooms = await Room.getRoomsByHotel(hotelId, filters);

    // Apply sorting
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;
    rooms.sort((a, b) => {
      const aVal = a[sortBy];
      const bVal = b[sortBy];
      const multiplier = sortOrder === 'desc' ? -1 : 1;
      
      if (aVal < bVal) return -1 * multiplier;
      if (aVal > bVal) return 1 * multiplier;
      return 0;
    });

    res.status(200).json({
      success: true,
      data: rooms,
      hotel: hotel.getSummary(),
      count: rooms.length
    });

  } catch (error) {
    console.error('Error fetching rooms by hotel:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid hotel ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to fetch rooms',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get single room by ID
// @route   GET /api/v1/rooms/:id
// @access  Public
const getRoomById = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id)
      .populate('hotel', 'name city address rating');

    if (!room) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Room not found',
          code: 'ROOM_NOT_FOUND'
        }
      });
    }

    res.status(200).json({
      success: true,
      data: room
    });

  } catch (error) {
    console.error('Error fetching room:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid room ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to fetch room',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Update room
// @route   PUT /api/v1/rooms/:id
// @access  Public
const updateRoom = async (req, res) => {
  try {
    const { roomNumber, roomType, price, amenities, maxOccupancy, description, isAvailable } = req.body;

    let room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Room not found',
          code: 'ROOM_NOT_FOUND'
        }
      });
    }

    // Check if updating room number would create duplicate
    if (roomNumber && roomNumber !== room.roomNumber) {
      const existingRoom = await Room.findOne({ 
        hotelId: room.hotelId, 
        roomNumber,
        _id: { $ne: req.params.id }
      });

      if (existingRoom) {
        return res.status(400).json({
          success: false,
          error: {
            message: `Room ${roomNumber} already exists in this hotel`,
            code: 'ROOM_EXISTS'
          }
        });
      }
    }

    // Update room
    room = await Room.findByIdAndUpdate(
      req.params.id,
      { roomNumber, roomType, price, amenities, maxOccupancy, description, isAvailable },
      { 
        new: true, 
        runValidators: true 
      }
    ).populate('hotel', 'name city address');

    res.status(200).json({
      success: true,
      data: room,
      message: 'Room updated successfully'
    });

  } catch (error) {
    console.error('Error updating room:', error);
    
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        error: {
          message: messages.join(', '),
          code: 'VALIDATION_ERROR'
        }
      });
    }

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid room ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to update room',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Delete room
// @route   DELETE /api/v1/rooms/:id
// @access  Public
const deleteRoom = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    
    if (!room) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Room not found',
          code: 'ROOM_NOT_FOUND'
        }
      });
    }

    // Check if room has active bookings
    const activeBookings = await Booking.countDocuments({
      roomId: req.params.id,
      status: 'confirmed',
      checkOutDate: { $gt: new Date() }
    });

    if (activeBookings > 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: `Cannot delete room. It has ${activeBookings} active bookings.`,
          code: 'ROOM_HAS_BOOKINGS'
        }
      });
    }

    await Room.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Room deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting room:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid room ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to delete room',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Check room availability for date range
// @route   GET /api/v1/rooms/:id/availability
// @access  Public
const checkRoomAvailability = async (req, res) => {
  try {
    const { checkInDate, checkOutDate } = req.query;

    if (!checkInDate || !checkOutDate) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Check-in and check-out dates are required',
          code: 'MISSING_DATES'
        }
      });
    }

    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);

    // Validate dates
    if (checkIn >= checkOut) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Check-out date must be after check-in date',
          code: 'INVALID_DATE_RANGE'
        }
      });
    }

    if (checkIn < new Date().setHours(0, 0, 0, 0)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Check-in date cannot be in the past',
          code: 'PAST_DATE'
        }
      });
    }

    const room = await Room.findById(req.params.id)
      .populate('hotel', 'name city');

    if (!room) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Room not found',
          code: 'ROOM_NOT_FOUND'
        }
      });
    }

    const isAvailable = await room.isAvailableForDates(checkIn, checkOut);

    // Calculate total price
    const totalPrice = Booking.calculateTotalPrice(room.price, checkIn, checkOut);
    const durationDays = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));

    res.status(200).json({
      success: true,
      data: {
        room: room.getSummary(),
        hotel: room.hotel,
        availability: {
          isAvailable,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          durationDays,
          pricePerNight: room.price,
          totalPrice
        }
      }
    });

  } catch (error) {
    console.error('Error checking room availability:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid room ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to check room availability',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get available rooms for date range
// @route   GET /api/v1/rooms/available
// @access  Public
const getAvailableRooms = async (req, res) => {
  try {
    const { hotelId, checkInDate, checkOutDate, roomType } = req.query;

    if (!hotelId || !checkInDate || !checkOutDate) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Hotel ID, check-in and check-out dates are required',
          code: 'MISSING_PARAMETERS'
        }
      });
    }

    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);

    // Validate dates
    if (checkIn >= checkOut) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Check-out date must be after check-in date',
          code: 'INVALID_DATE_RANGE'
        }
      });
    }

    // Get potentially available rooms
    const rooms = await Room.findAvailableRooms(hotelId, checkIn, checkOut, roomType);

    // Filter rooms that are actually available for the date range
    const availableRooms = [];
    for (const room of rooms) {
      const isAvailable = await room.isAvailableForDates(checkIn, checkOut);
      if (isAvailable) {
        const totalPrice = Booking.calculateTotalPrice(room.price, checkIn, checkOut);
        availableRooms.push({
          ...room.toObject(),
          totalPrice,
          durationDays: Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24))
        });
      }
    }

    res.status(200).json({
      success: true,
      data: availableRooms,
      searchCriteria: {
        hotelId,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        roomType
      },
      count: availableRooms.length
    });

  } catch (error) {
    console.error('Error getting available rooms:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid hotel ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get available rooms',
        code: 'SERVER_ERROR'
      }
    });
  }
};

module.exports = {
  createRoom,
  getRoomsByHotel,
  getRoomById,
  updateRoom,
  deleteRoom,
  checkRoomAvailability,
  getAvailableRooms
};