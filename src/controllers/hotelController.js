const Hotel = require('../models/Hotel');
const Room = require('../models/Room');

// @desc    Create a new hotel
// @route   POST /api/v1/hotels
// @access  Public
const createHotel = async (req, res) => {
  try {
    const { name, city, address, description, amenities, rating } = req.body;

    // Check if hotel with same name exists in the same city
    const existingHotel = await Hotel.findOne({ 
      name: { $regex: new RegExp(`^${name}$`, 'i') }, 
      city: { $regex: new RegExp(`^${city}$`, 'i') }
    });

    if (existingHotel) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Hotel with this name already exists in this city',
          code: 'HOTEL_EXISTS'
        }
      });
    }

    const hotel = await Hotel.create({
      name,
      city,
      address,
      description,
      amenities,
      rating
    });

    res.status(201).json({
      success: true,
      data: hotel,
      message: 'Hotel created successfully'
    });

  } catch (error) {
    console.error('Error creating hotel:', error);
    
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

    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to create hotel',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get all hotels with pagination
// @route   GET /api/v1/hotels
// @access  Public
const getAllHotels = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build sort options
    const sortBy = req.query.sortBy || 'name';
    const sortOrder = req.query.sortOrder === 'desc' ? -1 : 1;
    const sort = { [sortBy]: sortOrder };

    // Get hotels with pagination
    const hotels = await Hotel.find({})
      .select('name city address rating totalRooms createdAt')
      .sort(sort)
      .limit(limit)
      .skip(skip);

    // Get total count for pagination
    const total = await Hotel.countDocuments();

    res.status(200).json({
      success: true,
      data: hotels,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching hotels:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to fetch hotels',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get single hotel by ID
// @route   GET /api/v1/hotels/:id
// @access  Public
const getHotelById = async (req, res) => {
  try {
    const hotel = await Hotel.findById(req.params.id)
      .populate('rooms', 'roomNumber roomType price isAvailable maxOccupancy');

    if (!hotel) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Hotel not found',
          code: 'HOTEL_NOT_FOUND'
        }
      });
    }

    res.status(200).json({
      success: true,
      data: hotel
    });

  } catch (error) {
    console.error('Error fetching hotel:', error);
    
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
        message: 'Failed to fetch hotel',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Update hotel
// @route   PUT /api/v1/hotels/:id
// @access  Public
const updateHotel = async (req, res) => {
  try {
    const { name, city, address, description, amenities, rating } = req.body;

    // Check if hotel exists
    let hotel = await Hotel.findById(req.params.id);
    if (!hotel) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Hotel not found',
          code: 'HOTEL_NOT_FOUND'
        }
      });
    }

    // Check if updating name/city would create duplicate
    if (name && city) {
      const existingHotel = await Hotel.findOne({ 
        name: { $regex: new RegExp(`^${name}$`, 'i') }, 
        city: { $regex: new RegExp(`^${city}$`, 'i') },
        _id: { $ne: req.params.id }
      });

      if (existingHotel) {
        return res.status(400).json({
          success: false,
          error: {
            message: 'Hotel with this name already exists in this city',
            code: 'HOTEL_EXISTS'
          }
        });
      }
    }

    // Update hotel
    hotel = await Hotel.findByIdAndUpdate(
      req.params.id,
      { name, city, address, description, amenities, rating },
      { 
        new: true, 
        runValidators: true 
      }
    );

    res.status(200).json({
      success: true,
      data: hotel,
      message: 'Hotel updated successfully'
    });

  } catch (error) {
    console.error('Error updating hotel:', error);
    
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
        message: 'Failed to update hotel',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Delete hotel
// @route   DELETE /api/v1/hotels/:id
// @access  Public
const deleteHotel = async (req, res) => {
  try {
    const hotel = await Hotel.findById(req.params.id);
    
    if (!hotel) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Hotel not found',
          code: 'HOTEL_NOT_FOUND'
        }
      });
    }

    // Check if hotel has rooms
    const roomCount = await Room.countDocuments({ hotelId: req.params.id });
    if (roomCount > 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: `Cannot delete hotel. It has ${roomCount} rooms. Please delete all rooms first.`,
          code: 'HOTEL_HAS_ROOMS'
        }
      });
    }

    await Hotel.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Hotel deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting hotel:', error);
    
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
        message: 'Failed to delete hotel',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get hotel statistics
// @route   GET /api/v1/hotels/:id/stats
// @access  Public
const getHotelStats = async (req, res) => {
  try {
    const hotel = await Hotel.findById(req.params.id);
    
    if (!hotel) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Hotel not found',
          code: 'HOTEL_NOT_FOUND'
        }
      });
    }

    // Get room statistics
    const roomStats = await Room.aggregate([
      { $match: { hotelId: hotel._id } },
      {
        $group: {
          _id: '$roomType',
          count: { $sum: 1 },
          averagePrice: { $avg: '$price' },
          minPrice: { $min: '$price' },
          maxPrice: { $max: '$price' },
          availableRooms: {
            $sum: { $cond: [{ $eq: ['$isAvailable', true] }, 1, 0] }
          }
        }
      }
    ]);

    const totalRooms = await Room.countDocuments({ hotelId: req.params.id });
    const availableRooms = await Room.countDocuments({ 
      hotelId: req.params.id, 
      isAvailable: true 
    });

    res.status(200).json({
      success: true,
      data: {
        hotel: hotel.getSummary(),
        totalRooms,
        availableRooms,
        occupancyRate: totalRooms > 0 ? ((totalRooms - availableRooms) / totalRooms * 100).toFixed(2) : 0,
        roomTypeBreakdown: roomStats
      }
    });

  } catch (error) {
    console.error('Error fetching hotel stats:', error);
    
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
        message: 'Failed to fetch hotel statistics',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Search hotels by city and/or name
// @route   GET /api/v1/hotels/search
// @access  Public
const searchHotels = async (req, res) => {
  try {
    const { city, name, limit = 10, page = 1 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build search query
    let searchQuery = {};
    
    if (city) {
      searchQuery.city = { $regex: city, $options: 'i' }; // Case-insensitive search
    }
    
    if (name) {
      searchQuery.name = { $regex: name, $options: 'i' }; // Case-insensitive search
    }

    // If no search criteria provided, return error
    if (!city && !name) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Please provide city or name to search',
          code: 'MISSING_SEARCH_CRITERIA'
        }
      });
    }

    // Perform search with performance optimization
    const startTime = Date.now();
    
    const [hotels, total] = await Promise.all([
      Hotel.find(searchQuery)
        .select('name city address rating totalRooms createdAt')
        .sort({ name: 1 })
        .limit(parseInt(limit))
        .skip(skip)
        .lean(), // Use lean() for better performance
      Hotel.countDocuments(searchQuery)
    ]);

    const searchTime = Date.now() - startTime;

    res.status(200).json({
      success: true,
      data: hotels,
      searchInfo: {
        query: { city, name },
        resultsCount: hotels.length,
        totalMatches: total,
        searchTimeMs: searchTime,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error searching hotels:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to search hotels',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Advanced search hotels with filters
// @route   GET /api/v1/hotels/advanced-search
// @access  Public
const advancedSearchHotels = async (req, res) => {
  try {
    const {
      city,
      name,
      minRating,
      maxRating,
      hasRooms,
      sortBy = 'name',
      sortOrder = 'asc',
      limit = 10,
      page = 1
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build advanced search query
    let searchQuery = {};
    
    if (city) {
      searchQuery.city = { $regex: city, $options: 'i' };
    }
    
    if (name) {
      searchQuery.name = { $regex: name, $options: 'i' };
    }

    if (minRating || maxRating) {
      searchQuery.rating = {};
      if (minRating) searchQuery.rating.$gte = parseFloat(minRating);
      if (maxRating) searchQuery.rating.$lte = parseFloat(maxRating);
    }

    if (hasRooms === 'true') {
      searchQuery.totalRooms = { $gt: 0 };
    } else if (hasRooms === 'false') {
      searchQuery.totalRooms = 0;
    }

    // Build sort options
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const startTime = Date.now();

    const [hotels, total] = await Promise.all([
      Hotel.find(searchQuery)
        .select('name city address rating totalRooms createdAt')
        .sort(sort)
        .limit(parseInt(limit))
        .skip(skip)
        .lean(),
      Hotel.countDocuments(searchQuery)
    ]);

    const searchTime = Date.now() - startTime;

    res.status(200).json({
      success: true,
      data: hotels,
      searchInfo: {
        query: { city, name, minRating, maxRating, hasRooms },
        resultsCount: hotels.length,
        totalMatches: total,
        searchTimeMs: searchTime,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error in advanced search:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to perform advanced search',
        code: 'SERVER_ERROR'
      }
    });
  }
};

// @desc    Get search suggestions for autocomplete
// @route   GET /api/v1/hotels/suggestions
// @access  Public
const getSearchSuggestions = async (req, res) => {
  try {
    const { q, type = 'both', limit = 5 } = req.query;

    if (!q || q.length < 2) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Query must be at least 2 characters long',
          code: 'QUERY_TOO_SHORT'
        }
      });
    }

    const suggestions = {
      cities: [],
      hotelNames: []
    };

    // Get city suggestions
    if (type === 'city' || type === 'both') {
      const cities = await Hotel.distinct('city', {
        city: { $regex: q, $options: 'i' }
      });
      suggestions.cities = cities.slice(0, parseInt(limit));
    }

    // Get hotel name suggestions
    if (type === 'name' || type === 'both') {
      const hotels = await Hotel.find({
        name: { $regex: q, $options: 'i' }
      })
      .select('name city')
      .limit(parseInt(limit))
      .lean();
      
      suggestions.hotelNames = hotels.map(hotel => ({
        name: hotel.name,
        city: hotel.city
      }));
    }

    res.status(200).json({
      success: true,
      data: suggestions,
      query: q
    });

  } catch (error) {
    console.error('Error getting suggestions:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get suggestions',
        code: 'SERVER_ERROR'
      }
    });
  }
};

module.exports = {
  createHotel,
  getAllHotels,
  getHotelById,
  updateHotel,
  deleteHotel,
  getHotelStats,
  searchHotels,
  advancedSearchHotels,
  getSearchSuggestions
};