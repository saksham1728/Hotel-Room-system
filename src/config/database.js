const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      maxPoolSize: 20, // Increased connection pool size
      serverSelectionTimeoutMS: 60000, // 60 seconds
      socketTimeoutMS: 600000, // 10 minutes
      maxIdleTimeMS: 30000, // Close connections after 30 seconds of inactivity
      heartbeatFrequencyMS: 10000, // Send a ping every 10 seconds
    });
    
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    
    // Wait a moment for connection to be fully established
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Create database indexes for optimal performance
    try {
      const databaseIndexes = require('./indexes');
      await databaseIndexes.createAllIndexes();
    } catch (indexError) {
      console.warn('⚠️ Warning: Could not create indexes:', indexError.message);
    }
    
    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB disconnected');
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('🔄 MongoDB connection closed through app termination');
      process.exit(0);
    });
    
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;