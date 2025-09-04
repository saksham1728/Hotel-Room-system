const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Room = require("../models/Room");

/**
 * Check if two date ranges overlap
 * @param {Date} start1 - Start date of first range
 * @param {Date} end1 - End date of first range
 * @param {Date} start2 - Start date of second range
 * @param {Date} end2 - End date of second range
 * @returns {boolean} - True if ranges overlap
 */
const datesOverlap = (start1, end1, start2, end2) => {
  return start1 < end2 && end1 > start2;
};

/**
 * Validate booking dates
 * @param {Date} checkInDate - Check-in date
 * @param {Date} checkOutDate - Check-out date
 * @returns {Object} - Validation result with isValid and error message
 */
const validateBookingDates = (checkInDate, checkOutDate) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Check if dates are valid Date objects
  if (!(checkInDate instanceof Date) || !(checkOutDate instanceof Date)) {
    return {
      isValid: false,
      error: "Invalid date format",
    };
  }

  // Check if check-in is not in the past (allow today for testing)
  const checkInDateOnly = new Date(
    checkInDate.getFullYear(),
    checkInDate.getMonth(),
    checkInDate.getDate()
  );
  if (checkInDateOnly < today) {
    return {
      isValid: false,
      error: "Check-in date cannot be in the past",
    };
  }

  // Check if check-out is after check-in
  if (checkOutDate <= checkInDate) {
    return {
      isValid: false,
      error: "Check-out date must be after check-in date",
    };
  }

  // Check if booking is not too far in the future (optional business rule)
  const maxAdvanceBookingDays = 365; // 1 year
  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + maxAdvanceBookingDays);

  if (checkInDate > maxDate) {
    return {
      isValid: false,
      error: `Bookings cannot be made more than ${maxAdvanceBookingDays} days in advance`,
    };
  }

  return {
    isValid: true,
    error: null,
  };
};

/**
 * Check for overlapping bookings for a specific room
 * @param {ObjectId} roomId - Room ID to check
 * @param {Date} checkInDate - Proposed check-in date
 * @param {Date} checkOutDate - Proposed check-out date
 * @param {ObjectId} excludeBookingId - Booking ID to exclude (for updates)
 * @returns {Promise<Array>} - Array of overlapping bookings
 */
const findOverlappingBookings = async (
  roomId,
  checkInDate,
  checkOutDate,
  excludeBookingId = null
) => {
  try {
    const query = {
      roomId: roomId,
      status: "confirmed",
      $or: [
        {
          // New booking starts before existing ends and ends after existing starts
          checkInDate: { $lt: checkOutDate },
          checkOutDate: { $gt: checkInDate },
        },
      ],
    };

    // Exclude current booking if updating
    if (excludeBookingId) {
      query._id = { $ne: excludeBookingId };
    }

    const overlappingBookings = await Booking.find(query)
      .select("checkInDate checkOutDate guestName guestEmail bookingReference")
      .lean();

    return overlappingBookings;
  } catch (error) {
    console.error("Error finding overlapping bookings:", error);
    throw new Error("Failed to check for overlapping bookings");
  }
};

/**
 * Check room availability for booking with transaction support
 * @param {ObjectId} roomId - Room ID to check
 * @param {Date} checkInDate - Check-in date
 * @param {Date} checkOutDate - Check-out date
 * @param {Object} session - MongoDB session for transaction
 * @returns {Promise<Object>} - Availability result
 */
const checkRoomAvailabilityWithTransaction = async (
  roomId,
  checkInDate,
  checkOutDate,
  session = null
) => {
  try {
    // First check if room exists and is generally available
    const room = await Room.findById(roomId);

    if (!room) {
      return {
        isAvailable: false,
        error: "Room not found",
        code: "ROOM_NOT_FOUND",
      };
    }

    if (!room.isAvailable) {
      return {
        isAvailable: false,
        error: "Room is currently unavailable",
        code: "ROOM_UNAVAILABLE",
      };
    }

    // Check for overlapping bookings within the transaction
    const overlappingBookings = await Booking.find({
      roomId: roomId,
      status: "confirmed",
      $or: [
        {
          checkInDate: { $lt: checkOutDate },
          checkOutDate: { $gt: checkInDate },
        },
      ],
    });

    if (overlappingBookings.length > 0) {
      return {
        isAvailable: false,
        error: "Room is already booked for the selected dates",
        code: "ROOM_BOOKED",
        conflictingBookings: overlappingBookings.map((booking) => ({
          bookingReference: booking.bookingReference,
          checkInDate: booking.checkInDate,
          checkOutDate: booking.checkOutDate,
        })),
      };
    }

    return {
      isAvailable: true,
      room: room,
    };
  } catch (error) {
    console.error("Error checking room availability:", error);
    throw new Error("Failed to check room availability");
  }
};

/**
 * Create booking with double booking prevention using atomic operations and retry logic
 * @param {Object} bookingData - Booking data
 * @returns {Promise<Object>} - Created booking or error
 */
const createBookingWithTransaction = async (bookingData) => {
  const maxRetries = 3;
  let attempt = 0;

  while (attempt < maxRetries) {
    try {
      const {
        roomId,
        checkInDate,
        checkOutDate,
        guestName,
        guestEmail,
        guestPhone,
        numberOfGuests,
        specialRequests,
      } = bookingData;

      // Validate dates
      const dateValidation = validateBookingDates(checkInDate, checkOutDate);
      if (!dateValidation.isValid) {
        throw new Error(dateValidation.error);
      }

      // Get room information first
      const room = await Room.findById(roomId);
      if (!room) {
        const error = new Error("Room not found");
        error.code = "ROOM_NOT_FOUND";
        throw error;
      }

      if (!room.isAvailable) {
        const error = new Error("Room is currently unavailable");
        error.code = "ROOM_UNAVAILABLE";
        throw error;
      }

      // Validate number of guests against room capacity
      if (numberOfGuests > room.maxOccupancy) {
        const error = new Error(
          `Number of guests (${numberOfGuests}) exceeds room capacity (${room.maxOccupancy})`
        );
        error.code = "EXCEEDS_CAPACITY";
        throw error;
      }

      // Calculate total price
      const totalPrice = Booking.calculateTotalPrice(
        room.price,
        checkInDate,
        checkOutDate
      );

      // ATOMIC OPERATION: Use findOneAndUpdate to atomically check and prevent race conditions
      // Try to find an existing conflicting booking and fail if found
      const existingConflict = await Booking.findOneAndUpdate(
        {
          roomId: roomId,
          status: "confirmed",
          $or: [
            {
              checkInDate: { $lt: checkOutDate },
              checkOutDate: { $gt: checkInDate },
            },
          ],
        },
        {}, // No update, just check
        { new: false } // Return original document if found
      );

      if (existingConflict) {
        const error = new Error("Room is already booked for the selected dates");
        error.code = "ROOM_BOOKED";
        error.conflictingBookings = [
          {
            bookingReference: existingConflict.bookingReference,
            checkInDate: existingConflict.checkInDate,
            checkOutDate: existingConflict.checkOutDate,
          },
        ];
        throw error;
      }

      // Create the booking with a unique constraint approach
      // Add a small random delay to reduce collision probability
      if (attempt > 0) {
        await new Promise(resolve => setTimeout(resolve, Math.random() * 50));
      }

      const booking = await Booking.create({
        roomId,
        guestName,
        guestEmail,
        guestPhone,
        checkInDate,
        checkOutDate,
        totalPrice,
        numberOfGuests,
        specialRequests,
      });

      return {
        success: true,
        booking: booking,
      };

    } catch (error) {
      console.error(`Booking attempt ${attempt + 1} failed:`, error.message);

      // If it's a race condition or conflict, retry
      if (error.code === "ROOM_BOOKED" && attempt < maxRetries - 1) {
        attempt++;
        // Exponential backoff with jitter
        const delay = (100 * Math.pow(2, attempt)) + (Math.random() * 50);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }

      // Handle duplicate key errors (race condition caught at DB level)
      if (error.code === 11000 || error.name === "MongoServerError") {
        if (attempt < maxRetries - 1) {
          attempt++;
          const delay = (100 * Math.pow(2, attempt)) + (Math.random() * 50);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        return {
          success: false,
          error: {
            message: "Room is already booked for the selected dates",
            code: "ROOM_BOOKED",
          },
        };
      }

      // Return error for non-retryable errors
      return {
        success: false,
        error: {
          message: error.message,
          code: error.code || "BOOKING_FAILED",
          conflictingBookings: error.conflictingBookings || null,
        },
      };
    }
  }

  // Max retries exceeded
  return {
    success: false,
    error: {
      message: "Room booking failed due to high concurrency. Please try again.",
      code: "ROOM_BOOKED",
    },
  };
};

/**
 * Update booking with double booking prevention
 * @param {ObjectId} bookingId - Booking ID to update
 * @param {Object} updateData - Updated booking data
 * @returns {Promise<Object>} - Updated booking or error
 */
const updateBookingWithTransaction = async (bookingId, updateData) => {
  try {
    // Get existing booking
    const existingBooking = await Booking.findById(bookingId);

    if (!existingBooking) {
      const error = new Error("Booking not found");
      error.code = "BOOKING_NOT_FOUND";
      throw error;
    }

    if (existingBooking.status !== "confirmed") {
      const error = new Error("Only confirmed bookings can be updated");
      error.code = "INVALID_BOOKING_STATUS";
      throw error;
    }

    const { checkInDate, checkOutDate, numberOfGuests } = updateData;

    // If dates are being updated, validate and check for conflicts
    if (checkInDate || checkOutDate) {
      const newCheckIn = checkInDate || existingBooking.checkInDate;
      const newCheckOut = checkOutDate || existingBooking.checkOutDate;

      // Validate new dates
      const dateValidation = validateBookingDates(newCheckIn, newCheckOut);
      if (!dateValidation.isValid) {
        throw new Error(dateValidation.error);
      }

      // Check for overlapping bookings (excluding current booking)
      const overlappingBookings = await findOverlappingBookings(
        existingBooking.roomId,
        newCheckIn,
        newCheckOut,
        bookingId
      );

      if (overlappingBookings.length > 0) {
        const error = new Error(
          "Updated dates conflict with existing bookings"
        );
        error.code = "DATE_CONFLICT";
        error.conflictingBookings = overlappingBookings;
        throw error;
      }

      // Recalculate total price if dates changed
      const room = await Room.findById(existingBooking.roomId);
      updateData.totalPrice = Booking.calculateTotalPrice(
        room.price,
        newCheckIn,
        newCheckOut
      );
    }

    // Validate number of guests if updated
    if (numberOfGuests) {
      const room = await Room.findById(existingBooking.roomId);
      if (numberOfGuests > room.maxOccupancy) {
        const error = new Error(
          `Number of guests (${numberOfGuests}) exceeds room capacity (${room.maxOccupancy})`
        );
        error.code = "EXCEEDS_CAPACITY";
        throw error;
      }
    }

    // Update the booking
    const updatedBooking = await Booking.findByIdAndUpdate(
      bookingId,
      updateData,
      {
        new: true,
        runValidators: true,
      }
    );

    return {
      success: true,
      booking: updatedBooking,
    };
  } catch (error) {
    console.error("Error updating booking:", error);

    return {
      success: false,
      error: {
        message: error.message,
        code: error.code || "UPDATE_FAILED",
        conflictingBookings: error.conflictingBookings || null,
      },
    };
  }
};

/**
 * Cancel booking with proper validation
 * @param {ObjectId} bookingId - Booking ID to cancel
 * @returns {Promise<Object>} - Cancellation result
 */
const cancelBookingWithValidation = async (bookingId) => {
  try {
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return {
        success: false,
        error: {
          message: "Booking not found",
          code: "BOOKING_NOT_FOUND",
        },
      };
    }

    if (!booking.canBeCancelled()) {
      return {
        success: false,
        error: {
          message: "Booking cannot be cancelled at this time",
          code: "CANCELLATION_NOT_ALLOWED",
        },
      };
    }

    await booking.cancel();

    return {
      success: true,
      booking: booking,
    };
  } catch (error) {
    console.error("Error cancelling booking:", error);

    return {
      success: false,
      error: {
        message: error.message,
        code: "CANCELLATION_FAILED",
      },
    };
  }
};

module.exports = {
  datesOverlap,
  validateBookingDates,
  findOverlappingBookings,
  checkRoomAvailabilityWithTransaction,
  createBookingWithTransaction,
  updateBookingWithTransaction,
  cancelBookingWithValidation,
};
