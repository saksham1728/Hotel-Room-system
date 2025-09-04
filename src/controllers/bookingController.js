const Booking = require('../models/Booking');
const Room = require('../models/Room');
const Hotel = require('../models/Hotel');
const {
  createBookingWithTransaction,
  updateBookingWithTransaction,
  cancelBookingWithValidation
} = require('../utils/bookingUtils');

// @desc    Create a new booking
// @route   POST /api/v1/bookings
// @access  Public
const createBooking = async (req, res) => {
  try {
    const { roomId, guestName, guestEmail, guestPhone, checkInDate, checkOutDate, numberOfGuests, specialRequests } = req.body;

    // Convert date strings to Date objects
    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);

    // Validate required fields
    if (!roomId || !guestName || !guestEmail || !checkInDate || !checkOutDate) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Missing required fields: roomId, guestName, guestEmail, checkInDate, checkOutDate',
          code: 'MISSING_REQUIRED_FIELDS'
        }
      });
    }

    // Create booking using transaction-based utility
    const result = await createBookingWithTransaction({
      roomId,
      guestName,
      guestEmail,
      guestPhone,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      numberOfGuests: numberOfGuests || 1,
      specialRequests
    });

    if (!result.success) {
      const statusCode = result.error.code === 'ROOM_BOOKED' ? 409 : 400;
      return res.status(statusCode).json({
        success: false,
        error: result.error
      });
    }

    // Populate room and hotel information
    await result.booking.populate([
      {
        path: 'roomId',
        select: 'roomNumber roomType price maxOccupancy',
        populate: {
          path: 'hotelId',
          select: 'name city address'
        }
      }
    ]);

    res.status(201).json({
      success: true,
      data: result.booking,
      message: 'Booking created successfully'
    });

  } catch (error) {
    console.error('Error creating booking:', error);
    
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
        message: 'Failed to create booking',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get booking by ID
// @route   GET /api/v1/bookings/:id
// @access  Public
const getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate({
        path: 'roomId',
        select: 'roomNumber roomType price maxOccupancy amenities',
        populate: {
          path: 'hotelId',
          select: 'name city address rating'
        }
      });

    if (!booking) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Booking not found',
          code: 'BOOKING_NOT_FOUND'
        }
      });
    }

    res.status(200).json({
      success: true,
      data: booking
    });

  } catch (error) {
    console.error('Error fetching booking:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid booking ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to fetch booking',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get bookings by user email
// @route   GET /api/v1/bookings/user/:email
// @access  Public
const getBookingsByUser = async (req, res) => {
  try {
    const { email } = req.params;
    const { status, limit = 10, page = 1, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const options = {
      status,
      limit: parseInt(limit),
      skip,
      sortBy,
      sortOrder: sortOrder === 'asc' ? 1 : -1
    };

    const bookings = await Booking.getBookingsByUser(email, options);
    const total = await Booking.countDocuments({ 
      guestEmail: email,
      ...(status && { status })
    });

    res.status(200).json({
      success: true,
      data: bookings,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      },
      userEmail: email
    });

  } catch (error) {
    console.error('Error fetching user bookings:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to fetch user bookings',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Update booking
// @route   PUT /api/v1/bookings/:id
// @access  Public
const updateBooking = async (req, res) => {
  try {
    const { checkInDate, checkOutDate, numberOfGuests, specialRequests } = req.body;

    // Convert date strings to Date objects if provided
    const updateData = {};
    if (checkInDate) updateData.checkInDate = new Date(checkInDate);
    if (checkOutDate) updateData.checkOutDate = new Date(checkOutDate);
    if (numberOfGuests !== undefined) updateData.numberOfGuests = numberOfGuests;
    if (specialRequests !== undefined) updateData.specialRequests = specialRequests;

    // Use transaction-based update utility
    const result = await updateBookingWithTransaction(req.params.id, updateData);

    if (!result.success) {
      const statusCode = result.error.code === 'DATE_CONFLICT' ? 409 : 400;
      return res.status(statusCode).json({
        success: false,
        error: result.error
      });
    }

    // Populate room and hotel information
    await result.booking.populate([
      {
        path: 'roomId',
        select: 'roomNumber roomType price maxOccupancy',
        populate: {
          path: 'hotelId',
          select: 'name city address'
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: result.booking,
      message: 'Booking updated successfully'
    });

  } catch (error) {
    console.error('Error updating booking:', error);
    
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
          message: 'Invalid booking ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to update booking',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Cancel booking
// @route   PUT /api/v1/bookings/:id/cancel
// @access  Public
const cancelBooking = async (req, res) => {
  try {
    // Use validation-based cancel utility
    const result = await cancelBookingWithValidation(req.params.id);

    if (!result.success) {
      const statusCode = result.error.code === 'BOOKING_NOT_FOUND' ? 404 : 400;
      return res.status(statusCode).json({
        success: false,
        error: result.error
      });
    }

    res.status(200).json({
      success: true,
      data: result.booking,
      message: 'Booking cancelled successfully'
    });

  } catch (error) {
    console.error('Error cancelling booking:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid booking ID format',
          code: 'INVALID_ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to cancel booking',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get bookings by room (Admin function)
// @route   GET /api/v1/bookings/room/:roomId
// @access  Public
const getBookingsByRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { status, startDate, endDate, limit = 50, page = 1 } = req.query;

    // Verify room exists
    const room = await Room.findById(roomId).populate('hotelId', 'name city');
    if (!room) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Room not found',
          code: 'ROOM_NOT_FOUND'
        }
      });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const options = {
      status,
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
      limit: parseInt(limit),
      skip
    };

    const bookings = await Booking.getBookingsByRoom(roomId, options);
    
    // Get total count for pagination
    let countQuery = { roomId };
    if (status) countQuery.status = status;
    if (startDate || endDate) {
      countQuery.$or = [];
      if (startDate && endDate) {
        countQuery.$or.push({
          checkInDate: { $gte: new Date(startDate), $lte: new Date(endDate) }
        });
        countQuery.$or.push({
          checkOutDate: { $gte: new Date(startDate), $lte: new Date(endDate) }
        });
      } else if (startDate) {
        countQuery.checkOutDate = { $gte: new Date(startDate) };
      } else if (endDate) {
        countQuery.checkInDate = { $lte: new Date(endDate) };
      }
    }

    const total = await Booking.countDocuments(countQuery);

    res.status(200).json({
      success: true,
      data: bookings,
      room: {
        id: room._id,
        roomNumber: room.roomNumber,
        roomType: room.roomType,
        hotel: room.hotelId
      },
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error fetching room bookings:', error);
    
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
        message: 'Failed to fetch room bookings',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get booking statistics
// @route   GET /api/v1/bookings/stats
// @access  Public
const getBookingStats = async (req, res) => {
  try {
    const { startDate, endDate, hotelId } = req.query;

    // Build match criteria
    let matchCriteria = {};
    
    if (startDate || endDate) {
      matchCriteria.checkInDate = {};
      if (startDate) matchCriteria.checkInDate.$gte = new Date(startDate);
      if (endDate) matchCriteria.checkInDate.$lte = new Date(endDate);
    }

    if (hotelId) {
      // Get rooms for the hotel
      const rooms = await Room.find({ hotelId }).select('_id');
      const roomIds = rooms.map(room => room._id);
      matchCriteria.roomId = { $in: roomIds };
    }

    // Aggregate booking statistics
    const stats = await Booking.aggregate([
      { $match: matchCriteria },
      {
        $group: {
          _id: null,
          totalBookings: { $sum: 1 },
          confirmedBookings: {
            $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] }
          },
          cancelledBookings: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
          },
          totalRevenue: {
            $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, '$totalPrice', 0] }
          },
          averageBookingValue: {
            $avg: { $cond: [{ $eq: ['$status', 'confirmed'] }, '$totalPrice', null] }
          },
          averageStayDuration: { $avg: '$durationDays' }
        }
      }
    ]);

    // Get booking trends by status
    const statusBreakdown = await Booking.aggregate([
      { $match: matchCriteria },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalValue: { $sum: '$totalPrice' }
        }
      }
    ]);

    // Get top guests by booking count
    const topGuests = await Booking.aggregate([
      { $match: { ...matchCriteria, status: 'confirmed' } },
      {
        $group: {
          _id: '$guestEmail',
          bookingCount: { $sum: 1 },
          totalSpent: { $sum: '$totalPrice' },
          guestName: { $first: '$guestName' }
        }
      },
      { $sort: { bookingCount: -1 } },
      { $limit: 10 }
    ]);

    const result = {
      summary: stats[0] || {
        totalBookings: 0,
        confirmedBookings: 0,
        cancelledBookings: 0,
        totalRevenue: 0,
        averageBookingValue: 0,
        averageStayDuration: 0
      },
      statusBreakdown,
      topGuests,
      filters: {
        startDate,
        endDate,
        hotelId
      }
    };

    res.status(200).json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('Error fetching booking stats:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to fetch booking statistics',
        code: 'SERVER_ERROR'
      }
    });
  }
};

module.exports = {
  createBooking,
  getBookingById,
  getBookingsByUser,
  updateBooking,
  cancelBooking,
  getBookingsByRoom,
  getBookingStats
};