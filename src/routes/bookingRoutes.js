const express = require("express");
const {
  createBooking,
  getBookingById,
  getBookingsByUser,
  cancelBooking
} = require("../controllers/bookingController");
const rateLimiter = require('../middleware/rateLimiter');
const cacheMiddleware = require('../middleware/cache');

const router = express.Router();

// Booking routes with caching and rate limiting
router.post('/', rateLimiter.booking(), cacheMiddleware.bookingInvalidation(), createBooking);
router.get('/:id', cacheMiddleware.bookingCache(), getBookingById);
router.get('/user/:email', rateLimiter.userSpecific(), cacheMiddleware.bookingCache(), getBookingsByUser);
router.put('/:id/cancel', rateLimiter.booking(), cacheMiddleware.bookingInvalidation(), cancelBooking);

module.exports = router;
