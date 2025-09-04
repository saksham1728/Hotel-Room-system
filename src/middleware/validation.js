const validator = require('validator');

// Validation middleware for hotel creation/update
const validateHotel = (req, res, next) => {
  const { name, city, address, rating } = req.body;
  const errors = [];

  // Validate name
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.push('Hotel name must be at least 2 characters long');
  }

  // Validate city
  if (!city || typeof city !== 'string' || city.trim().length < 2) {
    errors.push('City must be at least 2 characters long');
  }

  // Validate address
  if (!address || typeof address !== 'string' || address.trim().length < 5) {
    errors.push('Address must be at least 5 characters long');
  }

  // Validate rating if provided
  if (rating !== undefined) {
    const ratingNum = parseFloat(rating);
    if (isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      errors.push('Rating must be a number between 1 and 5');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: {
        message: errors.join(', '),
        code: 'VALIDATION_ERROR'
      }
    });
  }

  next();
};

// Validation middleware for room creation/update
const validateRoom = (req, res, next) => {
  const { hotelId, roomNumber, roomType, price, maxOccupancy } = req.body;
  const errors = [];

  // Validate hotelId
  if (!hotelId || !validator.isMongoId(hotelId)) {
    errors.push('Valid hotel ID is required');
  }

  // Validate room number
  if (!roomNumber || typeof roomNumber !== 'string' || roomNumber.trim().length === 0) {
    errors.push('Room number is required');
  }

  // Validate room type
  const validRoomTypes = ['Single', 'Double', 'Suite'];
  if (!roomType || !validRoomTypes.includes(roomType)) {
    errors.push('Room type must be Single, Double, or Suite');
  }

  // Validate price
  const priceNum = parseFloat(price);
  if (!price || isNaN(priceNum) || priceNum < 0) {
    errors.push('Price must be a positive number');
  }

  // Validate max occupancy if provided
  if (maxOccupancy !== undefined) {
    const occupancyNum = parseInt(maxOccupancy);
    if (isNaN(occupancyNum) || occupancyNum < 1 || occupancyNum > 10) {
      errors.push('Max occupancy must be between 1 and 10');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: {
        message: errors.join(', '),
        code: 'VALIDATION_ERROR'
      }
    });
  }

  next();
};

// Validation middleware for booking creation/update
const validateBooking = (req, res, next) => {
  const { roomId, guestName, guestEmail, checkInDate, checkOutDate, numberOfGuests } = req.body;
  const errors = [];

  // Validate roomId
  if (!roomId || !validator.isMongoId(roomId)) {
    errors.push('Valid room ID is required');
  }

  // Validate guest name
  if (!guestName || typeof guestName !== 'string' || guestName.trim().length < 2) {
    errors.push('Guest name must be at least 2 characters long');
  }

  // Validate guest email
  if (!guestEmail || !validator.isEmail(guestEmail)) {
    errors.push('Valid guest email is required');
  }

  // Validate dates
  if (!checkInDate || !validator.isISO8601(checkInDate)) {
    errors.push('Valid check-in date is required (ISO 8601 format)');
  }

  if (!checkOutDate || !validator.isISO8601(checkOutDate)) {
    errors.push('Valid check-out date is required (ISO 8601 format)');
  }

  // Validate date order
  if (checkInDate && checkOutDate) {
    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);
    
    if (checkOut <= checkIn) {
      errors.push('Check-out date must be after check-in date');
    }
  }

  // Validate number of guests if provided
  if (numberOfGuests !== undefined) {
    const guestsNum = parseInt(numberOfGuests);
    if (isNaN(guestsNum) || guestsNum < 1 || guestsNum > 10) {
      errors.push('Number of guests must be between 1 and 10');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: {
        message: errors.join(', '),
        code: 'VALIDATION_ERROR'
      }
    });
  }

  next();
};

// Validation middleware for search parameters
const validateSearch = (req, res, next) => {
  const { city, name, minRating, maxRating, limit, page } = req.query;
  const errors = [];

  // Validate city if provided
  if (city && (typeof city !== 'string' || city.trim().length < 2)) {
    errors.push('City must be at least 2 characters long');
  }

  // Validate name if provided
  if (name && (typeof name !== 'string' || name.trim().length < 2)) {
    errors.push('Hotel name must be at least 2 characters long');
  }

  // Validate rating range if provided
  if (minRating !== undefined) {
    const minRatingNum = parseFloat(minRating);
    if (isNaN(minRatingNum) || minRatingNum < 1 || minRatingNum > 5) {
      errors.push('Minimum rating must be between 1 and 5');
    }
  }

  if (maxRating !== undefined) {
    const maxRatingNum = parseFloat(maxRating);
    if (isNaN(maxRatingNum) || maxRatingNum < 1 || maxRatingNum > 5) {
      errors.push('Maximum rating must be between 1 and 5');
    }
  }

  // Validate pagination parameters
  if (limit !== undefined) {
    const limitNum = parseInt(limit);
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      errors.push('Limit must be between 1 and 100');
    }
  }

  if (page !== undefined) {
    const pageNum = parseInt(page);
    if (isNaN(pageNum) || pageNum < 1) {
      errors.push('Page must be a positive number');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: {
        message: errors.join(', '),
        code: 'VALIDATION_ERROR'
      }
    });
  }

  next();
};

// Validation middleware for MongoDB ObjectId parameters
const validateObjectId = (paramName) => {
  return (req, res, next) => {
    const id = req.params[paramName];
    
    if (!id || !validator.isMongoId(id)) {
      return res.status(400).json({
        success: false,
        error: {
          message: `Invalid ${paramName} format`,
          code: 'INVALID_ID'
        }
      });
    }

    next();
  };
};

// Validation middleware for date range parameters
const validateDateRange = (req, res, next) => {
  const { checkInDate, checkOutDate, startDate, endDate } = req.query;
  const errors = [];

  // Validate check-in/check-out dates if provided
  if (checkInDate && !validator.isISO8601(checkInDate)) {
    errors.push('Check-in date must be in ISO 8601 format');
  }

  if (checkOutDate && !validator.isISO8601(checkOutDate)) {
    errors.push('Check-out date must be in ISO 8601 format');
  }

  if (checkInDate && checkOutDate) {
    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);
    
    if (checkOut <= checkIn) {
      errors.push('Check-out date must be after check-in date');
    }
  }

  // Validate start/end dates if provided
  if (startDate && !validator.isISO8601(startDate)) {
    errors.push('Start date must be in ISO 8601 format');
  }

  if (endDate && !validator.isISO8601(endDate)) {
    errors.push('End date must be in ISO 8601 format');
  }

  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (end <= start) {
      errors.push('End date must be after start date');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: {
        message: errors.join(', '),
        code: 'VALIDATION_ERROR'
      }
    });
  }

  next();
};

module.exports = {
  validateHotel,
  validateRoom,
  validateBooking,
  validateSearch,
  validateObjectId,
  validateDateRange
};