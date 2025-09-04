const mongoose = require('mongoose');

/**
 * Database Indexes Configuration
 * Optimizes query performance for the Hotel Booking Platform
 */

class DatabaseIndexes {
  constructor() {
    this.indexesCreated = false;
  }

  async createAllIndexes() {
    if (this.indexesCreated) {
      console.log('📊 Database indexes already created');
      return;
    }

    console.log('🔧 Creating database indexes...');

    try {
      await Promise.all([
        this.createHotelIndexes(),
        this.createRoomIndexes(),
        this.createBookingIndexes()
      ]);

      this.indexesCreated = true;
      console.log('✅ All database indexes created successfully');
    } catch (error) {
      console.error('❌ Error creating database indexes:', error.message);
      throw error;
    }
  }

  async createHotelIndexes() {
    const Hotel = mongoose.model('Hotel');
    
    console.log('📊 Creating Hotel indexes...');

    // Check if text index already exists and drop it if different
    try {
      const existingIndexes = await Hotel.collection.indexes();
      const textIndex = existingIndexes.find(idx => idx.key && idx.key._fts === 'text');
      
      if (textIndex && textIndex.name !== 'hotel_text_search') {
        console.log(`🗑️  Dropping existing text index: ${textIndex.name}`);
        await Hotel.collection.dropIndex(textIndex.name);
      }
    } catch (error) {
      console.log('📊 No existing text index to drop');
    }

    // Text search index for name and description
    try {
      await Hotel.collection.createIndex(
        { 
          name: 'text', 
          description: 'text',
          city: 'text'
        },
        { 
          name: 'hotel_text_search',
          weights: {
            name: 10,
            city: 5,
            description: 1
          }
        }
      );
    } catch (error) {
      if (error.message.includes('equivalent index already exists')) {
        console.log('📊 Text search index already exists with correct configuration');
      } else {
        throw error;
      }
    }

    // Create other indexes with error handling
    const indexes = [
      { fields: { city: 1 }, options: { name: 'hotel_city_index' } },
      { fields: { rating: -1 }, options: { name: 'hotel_rating_index' } },
      { fields: { isActive: 1 }, options: { name: 'hotel_active_index' } },
      { fields: { city: 1, rating: -1 }, options: { name: 'hotel_city_rating_index' } },
      { fields: { isActive: 1, city: 1 }, options: { name: 'hotel_active_city_index' } },
      { fields: { email: 1 }, options: { name: 'hotel_email_index', unique: true, sparse: true } }
    ];

    for (const { fields, options } of indexes) {
      try {
        await Hotel.collection.createIndex(fields, options);
      } catch (error) {
        if (error.message.includes('already exists')) {
          console.log(`📊 Index ${options.name} already exists`);
        } else {
          console.warn(`⚠️ Could not create index ${options.name}:`, error.message);
        }
      }
    }

    console.log('✅ Hotel indexes created');
  }

  async createRoomIndexes() {
    const Room = mongoose.model('Room');
    
    console.log('📊 Creating Room indexes...');

    const indexes = [
      { fields: { hotelId: 1, roomNumber: 1 }, options: { name: 'room_hotel_number_unique', unique: true } },
      { fields: { hotelId: 1, roomType: 1 }, options: { name: 'room_hotel_type_index' } },
      { fields: { hotelId: 1, isAvailable: 1 }, options: { name: 'room_hotel_available_index' } },
      { fields: { price: 1 }, options: { name: 'room_price_index' } },
      { fields: { maxOccupancy: 1 }, options: { name: 'room_occupancy_index' } },
      { fields: { hotelId: 1, isAvailable: 1, price: 1 }, options: { name: 'room_hotel_available_price_index' } },
      { fields: { hotelId: 1, roomType: 1, isAvailable: 1 }, options: { name: 'room_hotel_type_available_index' } }
    ];

    for (const { fields, options } of indexes) {
      try {
        await Room.collection.createIndex(fields, options);
      } catch (error) {
        if (error.message.includes('already exists')) {
          console.log(`📊 Index ${options.name} already exists`);
        } else {
          console.warn(`⚠️ Could not create index ${options.name}:`, error.message);
        }
      }
    }

    console.log('✅ Room indexes created');
  }

  async createBookingIndexes() {
    const Booking = mongoose.model('Booking');
    
    console.log('📊 Creating Booking indexes...');

    const indexes = [
      { fields: { roomId: 1, checkInDate: 1, checkOutDate: 1 }, options: { name: 'booking_room_dates_index' } },
      { fields: { guestEmail: 1 }, options: { name: 'booking_guest_email_index' } },
      { fields: { bookingReference: 1 }, options: { name: 'booking_reference_unique', unique: true, sparse: true } },
      { fields: { status: 1 }, options: { name: 'booking_status_index' } },
      { fields: { createdAt: -1 }, options: { name: 'booking_created_index' } },
      { fields: { checkInDate: 1 }, options: { name: 'booking_checkin_index' } },
      { fields: { roomId: 1, status: 1, checkInDate: 1, checkOutDate: 1 }, options: { name: 'booking_room_status_dates_index' } },
      { fields: { guestEmail: 1, status: 1 }, options: { name: 'booking_guest_status_index' } },
      { fields: { guestEmail: 1, checkInDate: 1 }, options: { name: 'booking_guest_checkin_index' } },
      { fields: { guestPhone: 1 }, options: { name: 'booking_guest_phone_index', sparse: true } }
    ];

    for (const { fields, options } of indexes) {
      try {
        await Booking.collection.createIndex(fields, options);
      } catch (error) {
        if (error.message.includes('already exists')) {
          console.log(`📊 Index ${options.name} already exists`);
        } else {
          console.warn(`⚠️ Could not create index ${options.name}:`, error.message);
        }
      }
    }

    console.log('✅ Booking indexes created');
  }

  async dropAllIndexes() {
    console.log('🗑️  Dropping all custom indexes...');

    try {
      const Hotel = mongoose.model('Hotel');
      const Room = mongoose.model('Room');
      const Booking = mongoose.model('Booking');

      // Drop custom indexes (keep default _id index)
      await Promise.all([
        this.dropCollectionIndexes(Hotel.collection, 'Hotel'),
        this.dropCollectionIndexes(Room.collection, 'Room'),
        this.dropCollectionIndexes(Booking.collection, 'Booking')
      ]);

      this.indexesCreated = false;
      console.log('✅ All custom indexes dropped');
    } catch (error) {
      console.error('❌ Error dropping indexes:', error.message);
      throw error;
    }
  }

  async dropCollectionIndexes(collection, modelName) {
    try {
      const indexes = await collection.indexes();
      
      for (const index of indexes) {
        // Skip the default _id index
        if (index.name !== '_id_') {
          await collection.dropIndex(index.name);
          console.log(`🗑️  Dropped ${modelName} index: ${index.name}`);
        }
      }
    } catch (error) {
      console.error(`❌ Error dropping ${modelName} indexes:`, error.message);
    }
  }

  async getIndexInfo() {
    try {
      const Hotel = mongoose.model('Hotel');
      const Room = mongoose.model('Room');
      const Booking = mongoose.model('Booking');

      const [hotelIndexes, roomIndexes, bookingIndexes] = await Promise.all([
        Hotel.collection.indexes(),
        Room.collection.indexes(),
        Booking.collection.indexes()
      ]);

      return {
        hotel: hotelIndexes,
        room: roomIndexes,
        booking: bookingIndexes
      };
    } catch (error) {
      console.error('❌ Error getting index info:', error.message);
      return null;
    }
  }

  async analyzeIndexUsage() {
    console.log('📊 Analyzing index usage...');

    try {
      const db = mongoose.connection.db;
      
      const collections = ['hotels', 'rooms', 'bookings'];
      const usage = {};

      for (const collectionName of collections) {
        const stats = await db.collection(collectionName).aggregate([
          { $indexStats: {} }
        ]).toArray();

        usage[collectionName] = stats.map(stat => ({
          name: stat.name,
          usageCount: stat.accesses.ops,
          lastUsed: stat.accesses.since
        }));
      }

      console.log('📊 Index usage analysis:', JSON.stringify(usage, null, 2));
      return usage;
    } catch (error) {
      console.error('❌ Error analyzing index usage:', error.message);
      return null;
    }
  }

  async explainQuery(model, query, options = {}) {
    try {
      const explanation = await model.find(query, null, options).explain('executionStats');
      
      console.log('🔍 Query Explanation:');
      console.log('Query:', JSON.stringify(query, null, 2));
      console.log('Execution Stats:', {
        executionTimeMillis: explanation.executionStats.executionTimeMillis,
        totalDocsExamined: explanation.executionStats.totalDocsExamined,
        totalDocsReturned: explanation.executionStats.totalDocsReturned,
        indexesUsed: explanation.executionStats.executionStages?.indexName || 'COLLSCAN'
      });

      return explanation;
    } catch (error) {
      console.error('❌ Error explaining query:', error.message);
      return null;
    }
  }

  // Performance monitoring
  async getCollectionStats() {
    try {
      const db = mongoose.connection.db;
      const collections = ['hotels', 'rooms', 'bookings'];
      const stats = {};

      for (const collectionName of collections) {
        const collStats = await db.collection(collectionName).stats();
        stats[collectionName] = {
          count: collStats.count,
          size: collStats.size,
          avgObjSize: collStats.avgObjSize,
          indexSizes: collStats.indexSizes,
          totalIndexSize: collStats.totalIndexSize
        };
      }

      return stats;
    } catch (error) {
      console.error('❌ Error getting collection stats:', error.message);
      return null;
    }
  }

  // Maintenance operations
  async reindexCollections() {
    console.log('🔧 Reindexing all collections...');

    try {
      const db = mongoose.connection.db;
      const collections = ['hotels', 'rooms', 'bookings'];

      for (const collectionName of collections) {
        await db.collection(collectionName).reIndex();
        console.log(`✅ Reindexed ${collectionName} collection`);
      }

      console.log('✅ All collections reindexed');
    } catch (error) {
      console.error('❌ Error reindexing collections:', error.message);
      throw error;
    }
  }

  // Validation
  async validateIndexes() {
    console.log('🔍 Validating database indexes...');

    try {
      const indexInfo = await this.getIndexInfo();
      const issues = [];

      // Check for required indexes
      const requiredIndexes = {
        hotel: ['hotel_city_index', 'hotel_text_search'],
        room: ['room_hotel_number_unique', 'room_hotel_available_index'],
        booking: ['booking_room_dates_index', 'booking_guest_email_index']
      };

      for (const [collection, required] of Object.entries(requiredIndexes)) {
        const existing = indexInfo[collection].map(idx => idx.name);
        
        for (const requiredIndex of required) {
          if (!existing.includes(requiredIndex)) {
            issues.push(`Missing required index: ${requiredIndex} on ${collection}`);
          }
        }
      }

      if (issues.length > 0) {
        console.log('⚠️  Index validation issues found:');
        issues.forEach(issue => console.log(`   - ${issue}`));
        return false;
      }

      console.log('✅ All required indexes are present');
      return true;
    } catch (error) {
      console.error('❌ Error validating indexes:', error.message);
      return false;
    }
  }
}

// Create singleton instance
const databaseIndexes = new DatabaseIndexes();

module.exports = databaseIndexes;