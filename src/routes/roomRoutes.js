const express = require('express');
const {
  getRoomsByHotel,
  createRoom,
  checkRoomAvailability
} = require('../controllers/roomController');
const rateLimiter = require('../middleware/rateLimiter');
const cacheMiddleware = require('../middleware/cache');

const router = express.Router();

// Room routes with caching and rate limiting
router.post('/', rateLimiter.creation(), cacheMiddleware.roomInvalidation(), createRoom);
router.get('/hotel/:hotelId', cacheMiddleware.roomCache(), getRoomsByHotel);
router.get('/:id/availability', rateLimiter.availability(), cacheMiddleware.availabilityCache(), checkRoomAvailability);

module.exports = router;