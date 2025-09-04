require('dotenv').config();
const mongoose = require('mongoose');
const Hotel = require('../models/Hotel');
const Room = require('../models/Room');
const Booking = require('../models/Booking');
const connectDB = require('../config/database');

// Sample data arrays
const cities = [
  'New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia',
  'San Antonio', 'San Diego', 'Dallas', 'San Jose', 'Austin', 'Jacksonville',
  'Fort Worth', 'Columbus', 'Charlotte', 'San Francisco', 'Indianapolis',
  'Seattle', 'Denver', 'Washington', 'Boston', 'El Paso', 'Nashville',
  'Detroit', 'Oklahoma City', 'Portland', 'Las Vegas', 'Memphis', 'Louisville',
  'Baltimore', 'Milwaukee', 'Albuquerque', 'Tucson', 'Fresno', 'Sacramento',
  'Kansas City', 'Mesa', 'Atlanta', 'Colorado Springs', 'Virginia Beach',
  'Raleigh', 'Omaha', 'Miami', 'Oakland', 'Minneapolis', 'Tulsa', 'Wichita',
  'New Orleans', 'Arlington', 'Cleveland'
];

const hotelNames = [
  'Grand', 'Royal', 'Imperial', 'Luxury', 'Premium', 'Elite', 'Majestic',
  'Palace', 'Crown', 'Golden', 'Silver', 'Diamond', 'Pearl', 'Emerald',
  'Sapphire', 'Ruby', 'Crystal', 'Platinum', 'Executive', 'Business',
  'Comfort', 'Deluxe', 'Superior', 'Prime', 'Central', 'Downtown', 'Uptown',
  'Riverside', 'Oceanview', 'Mountain', 'Garden', 'Park', 'Plaza', 'Tower',
  'Suites', 'Inn', 'Lodge', 'Resort', 'Boutique', 'Heritage'
];

const hotelTypes = ['Hotel', 'Inn', 'Resort', 'Lodge', 'Suites', 'Plaza'];

const amenities = [
  'Free WiFi', 'Swimming Pool', 'Fitness Center', 'Spa', 'Restaurant',
  'Room Service', 'Concierge', 'Valet Parking', 'Business Center',
  'Conference Rooms', 'Pet Friendly', 'Airport Shuttle', 'Laundry Service',
  'Dry Cleaning', 'Bar/Lounge', 'Breakfast Included', 'Air Conditioning',
  'Heating', 'Mini Bar', 'Safe', 'Balcony', 'Ocean View', 'City View',
  'Mountain View', 'Garden View', 'Jacuzzi', 'Sauna', 'Tennis Court',
  'Golf Course', 'Beach Access', 'Ski Access'
];

const roomTypes = ['Single', 'Double', 'Suite', 'Deluxe', 'Family'];

const firstNames = [
  'John', 'Jane', 'Michael', 'Sarah', 'David', 'Emily', 'Robert', 'Jessica',
  'William', 'Ashley', 'James', 'Amanda', 'Christopher', 'Stephanie', 'Daniel',
  'Melissa', 'Matthew', 'Nicole', 'Anthony', 'Elizabeth', 'Mark', 'Helen',
  'Donald', 'Deborah', 'Steven', 'Dorothy', 'Paul', 'Lisa', 'Andrew', 'Nancy'
];

const lastNames = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller',
  'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez',
  'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin',
  'Lee', 'Perez', 'Thompson', 'White', 'Harris', 'Sanchez', 'Clark',
  'Ramirez', 'Lewis', 'Robinson'
];

// Utility functions
const getRandomElement = (array) => array[Math.floor(Math.random() * array.length)];

const getRandomElements = (array, count) => {
  const shuffled = [...array].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
};

const generateRandomDate = (start, end) => {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
};

const generatePhoneNumber = () => {
  const areaCode = Math.floor(Math.random() * 900) + 100;
  const exchange = Math.floor(Math.random() * 900) + 100;
  const number = Math.floor(Math.random() * 9000) + 1000;
  return `+1${areaCode}${exchange}${number}`;
};

// Generate mock hotels
const generateMockHotels = (count = 1000) => {
  const hotels = [];
  
  for (let i = 0; i < count; i++) {
    const city = getRandomElement(cities);
    const hotelName = getRandomElement(hotelNames);
    const hotelType = getRandomElement(hotelTypes);
    const name = `${hotelName} ${hotelType}`;
    
    const hotel = {
      name: `${name} ${city}`,
      city: city,
      address: `${Math.floor(Math.random() * 9999) + 1} ${getRandomElement(['Main St', 'Oak Ave', 'Park Blvd', 'First St', 'Second Ave', 'Broadway', 'Center St', 'Elm St', 'Washington Ave', 'Lincoln Blvd'])}`,
      description: `A ${getRandomElement(['luxurious', 'comfortable', 'modern', 'elegant', 'stylish', 'contemporary'])} ${hotelType.toLowerCase()} located in the heart of ${city}. Perfect for both business and leisure travelers.`,
      amenities: getRandomElements(amenities, Math.floor(Math.random() * 8) + 3),
      rating: Math.round((Math.random() * 4 + 1) * 10) / 10, // 1.0 to 5.0
      contactEmail: `info@${name.toLowerCase().replace(/\s+/g, '')}${city.toLowerCase().replace(/\s+/g, '')}.com`,
      contactPhone: generatePhoneNumber(),
      isActive: Math.random() > 0.05 // 95% active
    };
    
    hotels.push(hotel);
  }
  
  return hotels;
};

// Generate mock rooms for hotels
const generateMockRooms = (hotels, roomsPerHotel = 50) => {
  const rooms = [];
  
  hotels.forEach(hotel => {
    const numRooms = Math.floor(Math.random() * roomsPerHotel) + 10; // 10-60 rooms per hotel
    
    for (let i = 1; i <= numRooms; i++) {
      const roomType = getRandomElement(roomTypes);
      let basePrice;
      
      // Set base price based on room type and hotel rating
      switch (roomType) {
        case 'Single':
          basePrice = 80 + (hotel.rating * 20);
          break;
        case 'Double':
          basePrice = 120 + (hotel.rating * 25);
          break;
        case 'Suite':
          basePrice = 200 + (hotel.rating * 40);
          break;
        case 'Deluxe':
          basePrice = 160 + (hotel.rating * 30);
          break;
        case 'Family':
          basePrice = 180 + (hotel.rating * 35);
          break;
        default:
          basePrice = 100;
      }
      
      // Add some randomness to price
      const price = Math.round((basePrice + (Math.random() * 50 - 25)) * 100) / 100;
      
      const room = {
        hotelId: hotel._id,
        roomNumber: `${Math.floor(i / 100) + 1}${String(i % 100).padStart(2, '0')}`,
        roomType: roomType,
        price: Math.max(price, 50), // Minimum $50
        capacity: roomType === 'Single' ? 1 : roomType === 'Family' ? 6 : roomType === 'Suite' ? 4 : roomType === 'Deluxe' ? 3 : 2,
        amenities: getRandomElements(amenities.filter(a => !['Swimming Pool', 'Fitness Center', 'Restaurant'].includes(a)), Math.floor(Math.random() * 5) + 2),
        description: `A ${getRandomElement(['spacious', 'cozy', 'elegant', 'modern', 'comfortable'])} ${roomType.toLowerCase()} room with ${getRandomElement(['city', 'garden', 'pool', 'mountain'])} view.`,
        isAvailable: Math.random() > 0.1, // 90% available
        floor: Math.floor(i / 20) + 1, // Distribute across floors
        size: roomType === 'Suite' ? 600 + Math.random() * 400 : roomType === 'Family' ? 500 + Math.random() * 300 : 300 + Math.random() * 200
      };
      
      rooms.push(room);
    }
  });
  
  return rooms;
};

// Generate mock bookings
const generateMockBookings = (rooms, count = 5000) => {
  const bookings = [];
  const now = new Date();
  const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
  const oneYearFromNow = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
  
  for (let i = 0; i < count; i++) {
    const room = getRandomElement(rooms);
    const firstName = getRandomElement(firstNames);
    const lastName = getRandomElement(lastNames);
    const guestName = `${firstName} ${lastName}`;
    const guestEmail = `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${getRandomElement(['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'company.com'])}`;
    
    // Generate random check-in date (past, present, or future)
    const checkInDate = generateRandomDate(oneYearAgo, oneYearFromNow);
    
    // Generate check-out date (1-14 days after check-in)
    const stayDuration = Math.floor(Math.random() * 14) + 1;
    const checkOutDate = new Date(checkInDate);
    checkOutDate.setDate(checkOutDate.getDate() + stayDuration);
    
    // Determine status based on dates
    let status = 'confirmed';
    if (checkOutDate < now) {
      status = getRandomElement(['completed', 'completed', 'completed', 'no-show']); // Mostly completed
    } else if (Math.random() < 0.05) {
      status = 'cancelled'; // 5% cancelled
    }
    
    const numberOfGuests = Math.min(Math.floor(Math.random() * (room.capacity || 2)) + 1, room.capacity || 2);
    const totalPrice = (room.price || 100) * stayDuration;
    
    // Safety check
    if (isNaN(numberOfGuests) || numberOfGuests < 1) {
      console.log('Invalid numberOfGuests for room:', room);
      continue;
    }
    
    // Generate unique booking reference
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(1000 + Math.random() * 9000);
    const bookingReference = `BK${timestamp}${random}${i}`;
    
    const booking = {
      roomId: room._id,
      guestName: guestName,
      guestEmail: guestEmail,
      guestPhone: generatePhoneNumber(),
      checkInDate: checkInDate,
      checkOutDate: checkOutDate,
      numberOfGuests: numberOfGuests,
      totalPrice: totalPrice,
      pricePerNight: room.price,
      numberOfNights: stayDuration,
      status: status,
      bookingReference: bookingReference,
      specialRequests: Math.random() > 0.7 ? getRandomElement([
        'Late check-in requested',
        'Extra towels needed',
        'Quiet room preferred',
        'High floor requested',
        'Early check-out',
        'Airport shuttle needed'
      ]) : undefined
    };
    
    bookings.push(booking);
  }
  
  return bookings;
};

// Main seeding functions
const seedHotels = async (count = 1000) => {
  try {
    console.log(`🌱 Generating ${count} mock hotels...`);
    const hotels = generateMockHotels(count);
    
    console.log('📝 Inserting hotels into database...');
    const insertedHotels = await Hotel.insertMany(hotels);
    
    console.log(`✅ Successfully created ${insertedHotels.length} hotels`);
    return insertedHotels;
  } catch (error) {
    console.error('❌ Error seeding hotels:', error.message);
    throw error;
  }
};

const seedRooms = async (hotels, roomsPerHotel = 50) => {
  try {
    console.log(`🌱 Generating rooms for ${hotels.length} hotels...`);
    const rooms = generateMockRooms(hotels, roomsPerHotel);
    
    console.log('📝 Inserting rooms into database...');
    const insertedRooms = await Room.insertMany(rooms);
    
    console.log(`✅ Successfully created ${insertedRooms.length} rooms`);
    return insertedRooms;
  } catch (error) {
    console.error('❌ Error seeding rooms:', error.message);
    throw error;
  }
};

const seedBookings = async (rooms, count = 5000) => {
  try {
    console.log(`🌱 Generating ${count} mock bookings...`);
    const bookings = generateMockBookings(rooms, count);
    
    console.log('📝 Inserting bookings into database...');
    const insertedBookings = await Booking.insertMany(bookings);
    
    console.log(`✅ Successfully created ${insertedBookings.length} bookings`);
    return insertedBookings;
  } catch (error) {
    console.error('❌ Error seeding bookings:', error.message);
    throw error;
  }
};

// Cleanup functions
const clearAllData = async () => {
  try {
    console.log('🧹 Clearing all existing data...');
    
    await Promise.all([
      Booking.deleteMany({}),
      Room.deleteMany({}),
      Hotel.deleteMany({})
    ]);
    
    console.log('✅ All data cleared successfully');
  } catch (error) {
    console.error('❌ Error clearing data:', error.message);
    throw error;
  }
};

const clearTestData = async () => {
  try {
    console.log('🧹 Clearing test data...');
    
    // Clear test bookings (those with test emails)
    await Booking.deleteMany({
      guestEmail: { $regex: /@(gmail|yahoo|hotmail|outlook|company)\.com$/ }
    });
    
    // Clear test hotels (those with generated names)
    const testHotelNames = hotelNames.flatMap(name => 
      hotelTypes.map(type => new RegExp(`${name} ${type}`, 'i'))
    );
    
    await Hotel.deleteMany({
      name: { $in: testHotelNames }
    });
    
    console.log('✅ Test data cleared successfully');
  } catch (error) {
    console.error('❌ Error clearing test data:', error.message);
    throw error;
  }
};

// Full seeding process
const seedAll = async (hotelCount = 1000, roomsPerHotel = 50, bookingCount = 5000) => {
  try {
    console.log('🚀 Starting full database seeding process...');
    const startTime = Date.now();
    
    // Connect to database
    await connectDB();
    
    // Clear existing data
    await clearAllData();
    
    // Seed hotels
    const hotels = await seedHotels(hotelCount);
    
    // Seed rooms
    const rooms = await seedRooms(hotels, roomsPerHotel);
    
    // Seed bookings
    const bookings = await seedBookings(rooms, bookingCount);
    
    const endTime = Date.now();
    const duration = (endTime - startTime) / 1000;
    
    console.log('🎉 Database seeding completed successfully!');
    console.log(`📊 Summary:`);
    console.log(`   - Hotels: ${hotels.length}`);
    console.log(`   - Rooms: ${rooms.length}`);
    console.log(`   - Bookings: ${bookings.length}`);
    console.log(`   - Duration: ${duration.toFixed(2)} seconds`);
    
    return {
      hotels: hotels.length,
      rooms: rooms.length,
      bookings: bookings.length,
      duration: duration
    };
    
  } catch (error) {
    console.error('❌ Seeding process failed:', error.message);
    throw error;
  }
};

// Performance test data generation (1M hotels)
const seedPerformanceData = async () => {
  try {
    console.log('🚀 Starting performance test data generation...');
    console.log('⚠️  This will generate 1M hotels and may take several minutes...');
    
    const startTime = Date.now();
    
    // Connect to database
    await connectDB();
    
    // Clear existing data
    await clearAllData();
    
    // Generate 1M hotels in batches to avoid memory issues
    const batchSize = 10000;
    const totalHotels = 1000000;
    const batches = Math.ceil(totalHotels / batchSize);
    
    console.log(`📦 Processing ${batches} batches of ${batchSize} hotels each...`);
    
    let totalInserted = 0;
    
    for (let i = 0; i < batches; i++) {
      const currentBatchSize = Math.min(batchSize, totalHotels - totalInserted);
      console.log(`📝 Processing batch ${i + 1}/${batches} (${currentBatchSize} hotels)...`);
      
      const hotels = generateMockHotels(currentBatchSize);
      await Hotel.insertMany(hotels);
      
      totalInserted += currentBatchSize;
      
      // Log progress every 10 batches
      if ((i + 1) % 10 === 0) {
        console.log(`✅ Progress: ${totalInserted.toLocaleString()}/${totalHotels.toLocaleString()} hotels (${((totalInserted / totalHotels) * 100).toFixed(1)}%)`);
      }
    }
    
    const endTime = Date.now();
    const duration = (endTime - startTime) / 1000;
    
    console.log('🎉 Performance data generation completed!');
    console.log(`📊 Generated ${totalInserted.toLocaleString()} hotels in ${duration.toFixed(2)} seconds`);
    console.log(`⚡ Rate: ${Math.round(totalInserted / duration).toLocaleString()} hotels/second`);
    
    return {
      hotels: totalInserted,
      duration: duration,
      rate: Math.round(totalInserted / duration)
    };
    
  } catch (error) {
    console.error('❌ Performance data generation failed:', error.message);
    throw error;
  }
};

// Export functions
module.exports = {
  generateMockHotels,
  generateMockRooms,
  generateMockBookings,
  seedHotels,
  seedRooms,
  seedBookings,
  seedAll,
  seedPerformanceData,
  clearAllData,
  clearTestData
};

// CLI execution
if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0];
  
  switch (command) {
    case 'all':
      const hotelCount = parseInt(args[1]) || 1000;
      const roomsPerHotel = parseInt(args[2]) || 50;
      const bookingCount = parseInt(args[3]) || 5000;
      seedAll(hotelCount, roomsPerHotel, bookingCount)
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
      break;
      
    case 'performance':
      seedPerformanceData()
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
      break;
      
    case 'clear':
      connectDB()
        .then(() => clearAllData())
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
      break;
      
    case 'clear-test':
      connectDB()
        .then(() => clearTestData())
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
      break;
      
    default:
      console.log('Usage:');
      console.log('  node seedData.js all [hotelCount] [roomsPerHotel] [bookingCount]');
      console.log('  node seedData.js performance');
      console.log('  node seedData.js clear');
      console.log('  node seedData.js clear-test');
      console.log('');
      console.log('Examples:');
      console.log('  node seedData.js all 1000 50 5000');
      console.log('  node seedData.js performance');
      process.exit(1);
  }
}