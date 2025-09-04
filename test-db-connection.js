const mongoose = require('mongoose');
const Hotel = require('./src/models/Hotel');

async function testConnection() {
  try {
    console.log('Testing MongoDB connection...');
    
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/hotel-booking', {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 10000,
    });
    
    console.log('✅ Connected to MongoDB');
    
    // Test simple insert
    console.log('Testing simple hotel insert...');
    const testHotel = new Hotel({
      name: 'Test Hotel Connection',
      description: 'Testing database connection',
      city: 'Test City',
      address: '123 Test Street',
      phone: '+1234567890',
      email: 'test-connection@hotel.com',
      rating: 4.0,
      amenities: ['WiFi'],
      totalRooms: 1
    });
    
    const savedHotel = await testHotel.save();
    console.log('✅ Hotel saved successfully:', savedHotel._id);
    
    // Test query
    const foundHotel = await Hotel.findById(savedHotel._id);
    console.log('✅ Hotel found successfully:', foundHotel.name);
    
    // Clean up
    await Hotel.findByIdAndDelete(savedHotel._id);
    console.log('✅ Test hotel deleted');
    
    console.log('✅ Database connection test passed!');
    
  } catch (error) {
    console.error('❌ Database connection test failed:', error.message);
    console.error('Error details:', error);
  } finally {
    await mongoose.connection.close();
    console.log('🔄 Connection closed');
  }
}

testConnection();