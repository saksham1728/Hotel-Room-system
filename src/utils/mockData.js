const Hotel = require('../models/Hotel');
const Room = require('../models/Room');
const Booking = require('../models/Booking');

// Indian cities for realistic data
const INDIAN_CITIES = [
  'Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Kolkata', 'Pune', 'Hyderabad',
  'Ahmedabad', 'Jaipur', 'Surat', 'Lucknow', 'Kanpur', 'Nagpur', 'Indore',
  'Thane', 'Bhopal', 'Visakhapatnam', 'Pimpri-Chinchwad', 'Patna', 'Vadodara',
  'Ghaziabad', 'Ludhiana', 'Agra', 'Nashik', 'Faridabad', 'Meerut', 'Rajkot',
  'Kalyan-Dombivali', 'Vasai-Virar', 'Varanasi', 'Srinagar', 'Aurangabad',
  'Dhanbad', 'Amritsar', 'Navi Mumbai', 'Allahabad', 'Ranchi', 'Howrah',
  'Coimbatore', 'Jabalpur', 'Gwalior', 'Vijayawada', 'Jodhpur', 'Madurai',
  'Raipur', 'Kota', 'Guwahati', 'Chandigarh', 'Solapur', 'Hubli-Dharwad'
];

// Hotel name prefixes and suffixes for variety
const HOTEL_PREFIXES = [
  'Grand', 'Royal', 'Imperial', 'Luxury', 'Premium', 'Elite', 'Golden',
  'Silver', 'Diamond', 'Pearl', 'Emerald', 'Sapphire', 'Crystal', 'Majestic',
  'Elegant', 'Classic', 'Modern', 'Heritage', 'Palace', 'Resort', 'Retreat'
];

const HOTEL_SUFFIXES = [
  'Hotel', 'Resort', 'Palace', 'Inn', 'Lodge', 'Suites', 'Residency',
  'Plaza', 'Tower', 'Heights', 'Gardens', 'Manor', 'Villa', 'Retreat',
  'Grand', 'Continental', 'International', 'Regency', 'Crown', 'Empire'
];

// Room amenities for realistic data
const ROOM_AMENITIES = [
  'WiFi', 'Air Conditioning', 'TV', 'Mini Bar', 'Room Service', 'Balcony',
  'City View', 'Sea View', 'Mountain View', 'Jacuzzi', 'Safe', 'Telephone',
  'Hair Dryer', 'Iron', 'Coffee Maker', 'Refrigerator', 'Microwave',
  'Sofa', 'Work Desk', 'Wardrobe', 'Bathroom Amenities', 'Towels'
];

// Guest names for booking data
const GUEST_NAMES = [
  'Rajesh Kumar', 'Priya Sharma', 'Amit Singh', 'Sneha Patel', 'Vikram Gupta',
  'Anita Verma', 'Suresh Reddy', 'Kavya Nair', 'Rohit Joshi', 'Meera Iyer',
  'Arjun Mehta', 'Pooja Agarwal', 'Kiran Rao', 'Deepika Malhotra', 'Sanjay Tiwari',
  'Ritu Bansal', 'Manoj Saxena', 'Shweta Kapoor', 'Rahul Pandey', 'Nisha Jain'
];

/**
 * Generate random number between min and max (inclusive)
 */
const randomBetween = (min, max) => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

/**
 * Get random element from array
 */
const randomElement = (array) => {
  return array[Math.floor(Math.random() * array.length)];
};

/**
 * Get random elements from array
 */
const randomElements = (array, count) => {
  const shuffled = [...array].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
};

/**
 * Generate random hotel name
 */
const generateHotelName = () => {
  const prefix = randomElement(HOTEL_PREFIXES);
  const suffix = randomElement(HOTEL_SUFFIXES);
  const number = Math.random() > 0.7 ? ` ${randomBetween(1, 999)}` : '';
  return `${prefix} ${suffix}${number}`;
};

/**
 * Generate random email
 */
const generateEmail = (name) => {
  const domains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'rediffmail.com'];
  const cleanName = name.toLowerCase().replace(/\s+/g, '.');
  return `${cleanName}@${randomElement(domains)}`;
};

/**
 * Generate random phone number
 */
const generatePhoneNumber = () => {
  const prefixes = ['+91-98', '+91-99', '+91-97', '+91-96', '+91-95'];
  const number = Math.floor(10000000 + Math.random() * 90000000);
  return `${randomElement(prefixes)}${number}`;
};

/**
 * Generate random date in future
 */
const generateFutureDate = (daysFromNow = 1, maxDaysFromNow = 365) => {
  const start = new Date();
  start.setDate(start.getDate() + daysFromNow);
  
  const end = new Date();
  end.setDate(end.getDate() + maxDaysFromNow);
  
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
};

/**
 * Generate mock hotels
 */
const generateMockHotels = (count = 1000) => {
  const hotels = [];
  
  for (let i = 0; i < count; i++) {
    const city = randomElement(INDIAN_CITIES);
    const name = generateHotelName();
    
    hotels.push({
      name,
      city,
      address: `${randomBetween(1, 999)} ${name} Street, ${city}`,
      description: `A beautiful ${name.toLowerCase()} located in the heart of ${city}. Perfect for business and leisure travelers.`,
      amenities: randomElements(ROOM_AMENITIES, randomBetween(3, 8)),
      rating: Math.round((3 + Math.random() * 2) * 10) / 10 // 3.0 to 5.0
    });
  }
  
  return hotels;
};

/**
 * Generate mock rooms for a hotel
 */
const generateMockRooms = (hotelId, count = 20) => {
  const rooms = [];
  const roomTypes = ['Single', 'Double', 'Suite'];
  const basePrices = { Single: 1000, Double: 1500, Suite: 3000 };
  
  for (let i = 1; i <= count; i++) {
    const roomType = randomElement(roomTypes);
    const floor = Math.ceil(i / 10);
    const roomNumber = `${floor}${String(i % 10 || 10).padStart(2, '0')}`;
    
    // Add some price variation
    const basePrice = basePrices[roomType];
    const priceVariation = randomBetween(-200, 500);
    const price = Math.max(500, basePrice + priceVariation);
    
    rooms.push({
      hotelId,
      roomNumber,
      roomType,
      price,
      isAvailable: Math.random() > 0.1, // 90% available
      amenities: randomElements(ROOM_AMENITIES, randomBetween(4, 10)),
      description: `Comfortable ${roomType.toLowerCase()} room with modern amenities and excellent service.`
    });
  }
  
  return rooms;
};

/**
 * Generate mock bookings for rooms
 */
const generateMockBookings = (rooms, bookingsPerRoom = 2) => {
  const bookings = [];
  
  rooms.forEach(room => {
    const numBookings = randomBetween(0, bookingsPerRoom);
    
    for (let i = 0; i < numBookings; i++) {
      const guestName = randomElement(GUEST_NAMES);
      const checkInDate = generateFutureDate(1, 180); // Next 6 months
      const checkOutDate = new Date(checkInDate);
      checkOutDate.setDate(checkOutDate.getDate() + randomBetween(1, 7)); // 1-7 days stay
      
      const durationDays = Math.ceil((checkOutDate - checkInDate) / (1000 * 60 * 60 * 24));
      const totalPrice = room.price * durationDays;
      
      bookings.push({
        roomId: room._id,
        guestName,
        guestEmail: generateEmail(guestName),
        guestPhone: generatePhoneNumber(),
        checkInDate,
        checkOutDate,
        totalPrice,
        numberOfGuests: randomBetween(1, room.roomType === 'Suite' ? 4 : room.roomType === 'Double' ? 2 : 1),
        status: Math.random() > 0.1 ? 'confirmed' : 'cancelled', // 90% confirmed
        specialRequests: Math.random() > 0.7 ? 'Late check-in requested' : undefined
      });
    }
  });
  
  return bookings;
};

/**
 * Create mock hotels using direct MongoDB operations to avoid buffering issues
 */
const createMockHotels = async (count = 1000) => {
  console.log(`Creating ${count} mock hotels using direct MongoDB operations...`);
  
  const mongoose = require('mongoose');
  const createdHotels = [];
  
  // Use direct MongoDB collection access to bypass Mongoose buffering
  const db = mongoose.connection.db;
  const hotelsCollection = db.collection('hotels');
  
  const batchSize = 50; // Smaller batches for better reliability
  
  for (let i = 0; i < count; i += batchSize) {
    const currentBatchSize = Math.min(batchSize, count - i);
    const batchNumber = Math.floor(i / batchSize) + 1;
    const totalBatches = Math.ceil(count / batchSize);
    
    console.log(`Processing batch ${batchNumber}/${totalBatches} (${currentBatchSize} hotels)...`);
    
    try {
      // Generate hotel data
      const hotelData = generateMockHotels(currentBatchSize);
      
      // Add MongoDB required fields
      const hotelsWithDefaults = hotelData.map(hotel => ({
        ...hotel,
        createdAt: new Date(),
        updatedAt: new Date(),
        __v: 0
      }));
      
      // Use direct MongoDB insertMany with timeout
      const result = await Promise.race([
        hotelsCollection.insertMany(hotelsWithDefaults, { 
          ordered: false,
          writeConcern: { w: 1, j: false }
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Direct insert timeout')), 15000)
        )
      ]);
      
      // Convert to Mongoose documents for compatibility
      const insertedHotels = result.insertedIds ? 
        Object.values(result.insertedIds).map((id, index) => ({
          _id: id,
          ...hotelsWithDefaults[index]
        })) : [];
      
      createdHotels.push(...insertedHotels);
      
      console.log(`✅ Batch ${batchNumber}: ${insertedHotels.length} hotels created (Total: ${createdHotels.length}/${count})`);
      
      // Small delay between batches
      if (i + batchSize < count) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
    } catch (error) {
      console.error(`❌ Error creating hotel batch ${batchNumber}: ${error.message}`);
      
      // Fallback to individual inserts for this batch
      console.log(`🔄 Trying individual inserts for batch ${batchNumber}...`);
      const hotelData = generateMockHotels(currentBatchSize);
      
      for (let j = 0; j < hotelData.length; j++) {
        try {
          const hotelDoc = {
            ...hotelData[j],
            createdAt: new Date(),
            updatedAt: new Date(),
            __v: 0
          };
          
          const result = await hotelsCollection.insertOne(hotelDoc);
          createdHotels.push({ _id: result.insertedId, ...hotelDoc });
        } catch (individualError) {
          console.warn(`⚠️ Failed to create individual hotel: ${individualError.message}`);
        }
      }
    }
  }
  
  console.log(`✅ Hotel creation complete: ${createdHotels.length}/${count} hotels created successfully`);
  return createdHotels;
};

/**
 * Create mock rooms using direct MongoDB operations
 */
const createMockRooms = async (hotels, roomsPerHotel = 20) => {
  console.log(`Creating rooms for ${hotels.length} hotels using direct MongoDB operations...`);
  
  const mongoose = require('mongoose');
  const db = mongoose.connection.db;
  const roomsCollection = db.collection('rooms');
  const hotelsCollection = db.collection('hotels');
  
  const allRooms = [];
  const batchSize = 25; // Process 25 hotels at a time
  
  for (let i = 0; i < hotels.length; i += batchSize) {
    const hotelBatch = hotels.slice(i, i + batchSize);
    const batchNumber = Math.floor(i / batchSize) + 1;
    const totalBatches = Math.ceil(hotels.length / batchSize);
    
    console.log(`Processing hotel batch ${batchNumber}/${totalBatches} (${hotelBatch.length} hotels)...`);
    
    // Collect all rooms for this batch
    const batchRooms = [];
    for (const hotel of hotelBatch) {
      const roomData = generateMockRooms(hotel._id, roomsPerHotel);
      const roomsWithDefaults = roomData.map(room => ({
        ...room,
        createdAt: new Date(),
        updatedAt: new Date(),
        __v: 0
      }));
      batchRooms.push(...roomsWithDefaults);
    }
    
    try {
      // Insert all rooms for this batch
      const result = await Promise.race([
        roomsCollection.insertMany(batchRooms, { 
          ordered: false,
          writeConcern: { w: 1, j: false }
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Room insert timeout')), 15000)
        )
      ]);
      
      const insertedRooms = result.insertedIds ? 
        Object.values(result.insertedIds).map((id, index) => ({
          _id: id,
          ...batchRooms[index]
        })) : [];
      
      allRooms.push(...insertedRooms);
      
      // Update hotel room counts
      for (const hotel of hotelBatch) {
        const hotelRoomCount = insertedRooms.filter(room => 
          room.hotelId.toString() === hotel._id.toString()
        ).length;
        
        try {
          await hotelsCollection.updateOne(
            { _id: hotel._id },
            { $set: { totalRooms: hotelRoomCount, updatedAt: new Date() } }
          );
        } catch (updateError) {
          console.warn(`⚠️ Failed to update hotel room count: ${updateError.message}`);
        }
      }
      
      console.log(`✅ Batch ${batchNumber}: ${insertedRooms.length} rooms created (Total: ${allRooms.length})`);
      
    } catch (error) {
      console.error(`❌ Error creating rooms for batch ${batchNumber}: ${error.message}`);
      // Continue with next batch
    }
    
    // Small delay between batches
    if (i + batchSize < hotels.length) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  
  console.log(`✅ Room creation complete: ${allRooms.length} rooms created successfully`);
  return allRooms;
};

/**
 * Create mock bookings for existing rooms
 */
const createMockBookings = async (rooms, bookingsPerRoom = 2) => {
  console.log(`Creating bookings for ${rooms.length} rooms...`);
  
  const bookingData = generateMockBookings(rooms, bookingsPerRoom);
  
  // Insert in batches
  const batchSize = 1000;
  const createdBookings = [];
  
  for (let i = 0; i < bookingData.length; i += batchSize) {
    const batch = bookingData.slice(i, i + batchSize);
    
    try {
      const bookings = await Booking.insertMany(batch, { ordered: false });
      createdBookings.push(...bookings);
      
      console.log(`Created bookings ${i + 1} to ${Math.min(i + batchSize, bookingData.length)}`);
    } catch (error) {
      console.error(`Error creating booking batch:`, error.message);
    }
  }
  
  console.log(`Successfully created ${createdBookings.length} bookings`);
  return createdBookings;
};

/**
 * Create complete mock dataset
 */
const createCompleteDataset = async (hotelCount = 1000, roomsPerHotel = 20, bookingsPerRoom = 2) => {
  console.log('Starting complete dataset creation...');
  const startTime = Date.now();
  
  try {
    // Create hotels
    const hotels = await createMockHotels(hotelCount);
    
    // Create rooms
    const rooms = await createMockRooms(hotels, roomsPerHotel);
    
    // Create bookings
    const bookings = await createMockBookings(rooms, bookingsPerRoom);
    
    const endTime = Date.now();
    const duration = (endTime - startTime) / 1000;
    
    console.log('\n=== Dataset Creation Complete ===');
    console.log(`Hotels created: ${hotels.length}`);
    console.log(`Rooms created: ${rooms.length}`);
    console.log(`Bookings created: ${bookings.length}`);
    console.log(`Total time: ${duration.toFixed(2)} seconds`);
    
    return { hotels, rooms, bookings };
  } catch (error) {
    console.error('Error creating dataset:', error);
    throw error;
  }
};

/**
 * Clean up all test data
 */
const cleanupTestData = async () => {
  console.log('Cleaning up test data...');
  
  try {
    await Promise.all([
      Booking.deleteMany({}),
      Room.deleteMany({}),
      Hotel.deleteMany({})
    ]);
    
    console.log('Test data cleanup complete');
  } catch (error) {
    console.error('Error cleaning up test data:', error);
    throw error;
  }
};

/**
 * Create performance test dataset (1M hotels)
 */
const createPerformanceDataset = async () => {
  console.log('Creating performance test dataset (1M hotels)...');
  
  return createCompleteDataset(1000000, 5, 1); // 1M hotels, 5 rooms each, 1 booking per room
};

module.exports = {
  generateMockHotels,
  generateMockRooms,
  generateMockBookings,
  createMockHotels,
  createMockRooms,
  createMockBookings,
  createCompleteDataset,
  cleanupTestData,
  createPerformanceDataset,
  // Utility functions
  randomBetween,
  randomElement,
  randomElements,
  generateHotelName,
  generateEmail,
  generatePhoneNumber,
  generateFutureDate
};