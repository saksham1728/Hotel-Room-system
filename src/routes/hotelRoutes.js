const express = require('express');
const {
  getAllHotels,
  createHotel,
  getHotelById,
  searchHotels
} = require('../controllers/hotelController');
const rateLimiter = require('../middleware/rateLimiter');
const cacheMiddleware = require('../middleware/cache');

const router = express.Router();

// Hotel routes with caching and rate limiting
router.get('/', cacheMiddleware.hotelCache(), getAllHotels);
router.post('/', rateLimiter.creation(), cacheMiddleware.hotelInvalidation(), createHotel);
router.get('/search', rateLimiter.search(), cacheMiddleware.searchCache(), searchHotels);
router.get('/:id', cacheMiddleware.hotelCache(), getHotelById);

module.exports = router;