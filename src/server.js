require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/database");
const redisClient = require("./config/redis");
const databaseIndexes = require("./config/indexes");

// Import routes
const hotelRoutes = require("./routes/hotelRoutes");
const roomRoutes = require("./routes/roomRoutes");
const bookingRoutes = require("./routes/bookingRoutes");

// Import middleware
const rateLimiter = require("./middleware/rateLimiter");
const cacheMiddleware = require("./middleware/cache");

const app = express();

// Connect to MongoDB
connectDB();

// Connect to Redis (optional - for caching)
redisClient.connect().catch((err) => {
  console.log(
    "Redis connection failed, continuing without caching:",
    err.message
  );
});

// Create database indexes
databaseIndexes.createAllIndexes().catch((err) => {
  console.log("Database indexes creation failed:", err.message);
});

// Basic middleware
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting middleware - TEMPORARILY DISABLED FOR TESTING
// app.use(rateLimiter.monitor()); // Monitor rate limits
// app.use(rateLimiter.burst()); // Prevent rapid-fire requests
// app.use('/api/', rateLimiter.general()); // General API rate limiting

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Hotel Booking Platform API is running",
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.use("/api/v1/hotels", hotelRoutes);
app.use("/api/v1/rooms", roomRoutes);
app.use("/api/v1/bookings", bookingRoutes);

// Global error handling middleware
app.use((error, req, res, next) => {
  console.error("❌ Server Error:", error.message);
  res.status(500).json({
    success: false,
    error: { message: "Internal server error" },
  });
});

// Handle undefined routes
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      message: "Route not found",
      code: "ROUTE_NOT_FOUND",
    },
  });
});

// Start server only if not in test environment
if (process.env.NODE_ENV !== "test") {
  const PORT = process.env.PORT || 3000;

  const server = app.listen(PORT, () => {
    console.log(
      `Server running on port ${PORT} in ${process.env.NODE_ENV} mode`
    );
  });

  // Graceful shutdown
  process.on("SIGTERM", () => {
    console.log("SIGTERM received, shutting down gracefully");
    server.close(() => {
      console.log("Process terminated");
      process.exit(0);
    });
  });

  process.on("SIGINT", () => {
    console.log("SIGINT received, shutting down gracefully");
    server.close(() => {
      console.log("Process terminated");
      process.exit(0);
    });
  });
}

module.exports = app;
