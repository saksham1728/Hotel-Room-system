const redisClient = require('../config/redis');

/**
 * Caching Middleware for Hotel Booking Platform
 * Provides Redis-based caching with fallback to in-memory cache
 */

class CacheMiddleware {
  constructor() {
    // In-memory cache fallback when Redis is unavailable
    this.memoryCache = new Map();
    this.memoryCacheTTL = new Map();
    this.maxMemoryCacheSize = 1000;
    
    // Default TTL values (in seconds)
    this.defaultTTL = {
      hotels: 300,        // 5 minutes
      rooms: 180,         // 3 minutes
      bookings: 60,       // 1 minute
      search: 300,        // 5 minutes
      availability: 60    // 1 minute
    };

    // Start memory cache cleanup interval
    this.startMemoryCacheCleanup();
  }

  // Memory cache cleanup
  startMemoryCacheCleanup() {
    setInterval(() => {
      this.cleanupMemoryCache();
    }, 60000); // Clean up every minute
  }

  cleanupMemoryCache() {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, expiry] of this.memoryCacheTTL.entries()) {
      if (now > expiry) {
        this.memoryCache.delete(key);
        this.memoryCacheTTL.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      console.log(`🧹 Cleaned ${cleaned} expired items from memory cache`);
    }

    // Limit memory cache size
    if (this.memoryCache.size > this.maxMemoryCacheSize) {
      const excess = this.memoryCache.size - this.maxMemoryCacheSize;
      const keysToDelete = Array.from(this.memoryCache.keys()).slice(0, excess);
      
      keysToDelete.forEach(key => {
        this.memoryCache.delete(key);
        this.memoryCacheTTL.delete(key);
      });

      console.log(`🧹 Removed ${excess} items to limit memory cache size`);
    }
  }

  // Get from cache (Redis first, then memory fallback)
  async get(key) {
    try {
      // Try Redis first
      const redisValue = await redisClient.get(key);
      if (redisValue !== null) {
        return redisValue;
      }

      // Fallback to memory cache
      const now = Date.now();
      const expiry = this.memoryCacheTTL.get(key);
      
      if (expiry && now <= expiry) {
        return this.memoryCache.get(key);
      }

      // Clean up expired memory cache entry
      if (expiry && now > expiry) {
        this.memoryCache.delete(key);
        this.memoryCacheTTL.delete(key);
      }

      return null;
    } catch (error) {
      console.error('❌ Cache GET error:', error.message);
      return null;
    }
  }

  // Set in cache (Redis and memory)
  async set(key, value, ttlSeconds = 300) {
    try {
      // Set in Redis
      await redisClient.set(key, value, ttlSeconds);

      // Set in memory cache as backup
      this.memoryCache.set(key, value);
      this.memoryCacheTTL.set(key, Date.now() + (ttlSeconds * 1000));

      return true;
    } catch (error) {
      console.error('❌ Cache SET error:', error.message);
      
      // If Redis fails, at least set in memory
      this.memoryCache.set(key, value);
      this.memoryCacheTTL.set(key, Date.now() + (ttlSeconds * 1000));
      
      return false;
    }
  }

  // Delete from cache
  async del(key) {
    try {
      await redisClient.del(key);
      this.memoryCache.delete(key);
      this.memoryCacheTTL.delete(key);
      return true;
    } catch (error) {
      console.error('❌ Cache DEL error:', error.message);
      return false;
    }
  }

  // Clear cache by pattern
  async clearPattern(pattern) {
    try {
      await redisClient.deletePattern(pattern);
      
      // Clear matching keys from memory cache
      const regex = new RegExp(pattern.replace(/\*/g, '.*'));
      for (const key of this.memoryCache.keys()) {
        if (regex.test(key)) {
          this.memoryCache.delete(key);
          this.memoryCacheTTL.delete(key);
        }
      }
      
      return true;
    } catch (error) {
      console.error('❌ Cache CLEAR PATTERN error:', error.message);
      return false;
    }
  }

  // Cache middleware factory
  createCacheMiddleware(options = {}) {
    const {
      keyGenerator,
      ttl = this.defaultTTL.hotels,
      condition = () => true,
      skipCache = false
    } = options;

    return async (req, res, next) => {
      if (skipCache || !condition(req)) {
        return next();
      }

      try {
        // Generate cache key
        const cacheKey = keyGenerator ? keyGenerator(req) : this.generateDefaultKey(req);
        
        // Try to get from cache
        const cachedData = await this.get(cacheKey);
        
        if (cachedData) {
          console.log(`💾 Cache HIT: ${cacheKey}`);
          return res.json(cachedData);
        }

        console.log(`💾 Cache MISS: ${cacheKey}`);

        // Store original res.json
        const originalJson = res.json;

        // Override res.json to cache the response
        res.json = (data) => {
          // Only cache successful responses
          if (data && data.success) {
            this.set(cacheKey, data, ttl).catch(error => {
              console.error('❌ Error caching response:', error.message);
            });
          }

          // Call original res.json
          return originalJson.call(res, data);
        };

        next();
      } catch (error) {
        console.error('❌ Cache middleware error:', error.message);
        next();
      }
    };
  }

  // Default key generator
  generateDefaultKey(req) {
    const { method, originalUrl, query, params } = req;
    const queryString = Object.keys(query).length > 0 ? JSON.stringify(query) : '';
    const paramsString = Object.keys(params).length > 0 ? JSON.stringify(params) : '';
    
    return `${method}:${originalUrl}:${queryString}:${paramsString}`;
  }

  // Specific cache middleware for different endpoints

  // Hotel caching
  hotelCache(ttl = this.defaultTTL.hotels) {
    return this.createCacheMiddleware({
      keyGenerator: (req) => {
        if (req.params.id) {
          return redisClient.hotelCacheKey(req.params.id);
        }
        return redisClient.hotelSearchCacheKey(req.query);
      },
      ttl,
      condition: (req) => req.method === 'GET'
    });
  }

  // Room caching
  roomCache(ttl = this.defaultTTL.rooms) {
    return this.createCacheMiddleware({
      keyGenerator: (req) => {
        if (req.params.id) {
          return redisClient.roomCacheKey(req.params.id);
        }
        if (req.params.hotelId) {
          return redisClient.generateKey('rooms_by_hotel', req.params.hotelId, JSON.stringify(req.query));
        }
        return this.generateDefaultKey(req);
      },
      ttl,
      condition: (req) => req.method === 'GET'
    });
  }

  // Room availability caching
  availabilityCache(ttl = this.defaultTTL.availability) {
    return this.createCacheMiddleware({
      keyGenerator: (req) => {
        const { id } = req.params;
        const { checkInDate, checkOutDate } = req.query;
        return redisClient.roomAvailabilityCacheKey(id, checkInDate, checkOutDate);
      },
      ttl,
      condition: (req) => req.method === 'GET' && req.query.checkInDate && req.query.checkOutDate
    });
  }

  // Booking caching
  bookingCache(ttl = this.defaultTTL.bookings) {
    return this.createCacheMiddleware({
      keyGenerator: (req) => {
        if (req.params.id) {
          return redisClient.bookingCacheKey(req.params.id);
        }
        if (req.params.email) {
          return redisClient.userBookingsCacheKey(req.params.email);
        }
        return this.generateDefaultKey(req);
      },
      ttl,
      condition: (req) => req.method === 'GET'
    });
  }

  // Search results caching
  searchCache(ttl = this.defaultTTL.search) {
    return this.createCacheMiddleware({
      keyGenerator: (req) => {
        return redisClient.generateKey('search', JSON.stringify(req.query));
      },
      ttl,
      condition: (req) => req.method === 'GET' && Object.keys(req.query).length > 0
    });
  }

  // Cache invalidation middleware
  invalidateCache(patterns = []) {
    return async (req, res, next) => {
      // Store original res.json
      const originalJson = res.json;

      // Override res.json to invalidate cache after successful operations
      res.json = async (data) => {
        // Only invalidate cache for successful operations
        if (data && data.success && ['POST', 'PUT', 'DELETE'].includes(req.method)) {
          try {
            for (const pattern of patterns) {
              await this.clearPattern(pattern);
              console.log(`🗑️  Invalidated cache pattern: ${pattern}`);
            }
          } catch (error) {
            console.error('❌ Error invalidating cache:', error.message);
          }
        }

        // Call original res.json
        return originalJson.call(res, data);
      };

      next();
    };
  }

  // Smart cache invalidation based on operation
  smartInvalidation() {
    return this.invalidateCache([
      'hotel:*',
      'room:*',
      'booking:*',
      'search:*',
      'rooms_by_hotel:*',
      'room_availability:*',
      'user_bookings:*'
    ]);
  }

  // Specific invalidation patterns
  hotelInvalidation() {
    return this.invalidateCache([
      'hotel:*',
      'hotel_search:*',
      'search:*'
    ]);
  }

  roomInvalidation() {
    return this.invalidateCache([
      'room:*',
      'rooms_by_hotel:*',
      'room_availability:*',
      'search:*'
    ]);
  }

  bookingInvalidation() {
    return this.invalidateCache([
      'booking:*',
      'user_bookings:*',
      'room_availability:*'
    ]);
  }

  // Cache warming - preload frequently accessed data
  async warmCache() {
    console.log('🔥 Warming up cache...');

    try {
      const Hotel = require('../models/Hotel');
      const Room = require('../models/Room');

      // Cache popular hotels
      const popularHotels = await Hotel.find({ isActive: true })
        .sort({ rating: -1 })
        .limit(10);

      for (const hotel of popularHotels) {
        const cacheKey = redisClient.hotelCacheKey(hotel._id);
        await this.set(cacheKey, hotel, this.defaultTTL.hotels);
      }

      // Cache rooms for popular hotels
      for (const hotel of popularHotels) {
        const rooms = await Room.find({ hotelId: hotel._id, isAvailable: true });
        const cacheKey = redisClient.generateKey('rooms_by_hotel', hotel._id, '{}');
        await this.set(cacheKey, { success: true, data: rooms }, this.defaultTTL.rooms);
      }

      console.log('✅ Cache warmed successfully');
    } catch (error) {
      console.error('❌ Error warming cache:', error.message);
    }
  }

  // Cache statistics
  async getStats() {
    try {
      const redisStatus = redisClient.getStatus();
      
      return {
        redis: redisStatus,
        memoryCache: {
          size: this.memoryCache.size,
          maxSize: this.maxMemoryCacheSize,
          ttlEntries: this.memoryCacheTTL.size
        },
        defaultTTL: this.defaultTTL
      };
    } catch (error) {
      console.error('❌ Error getting cache stats:', error.message);
      return null;
    }
  }

  // Health check
  async healthCheck() {
    try {
      const testKey = 'health_check_test';
      const testValue = { timestamp: Date.now() };

      // Test Redis
      const redisWorking = await redisClient.ping();
      
      // Test cache operations
      await this.set(testKey, testValue, 10);
      const retrieved = await this.get(testKey);
      await this.del(testKey);

      const cacheWorking = retrieved && retrieved.timestamp === testValue.timestamp;

      return {
        redis: redisWorking,
        cache: cacheWorking,
        memoryCache: this.memoryCache.size < this.maxMemoryCacheSize
      };
    } catch (error) {
      console.error('❌ Cache health check failed:', error.message);
      return {
        redis: false,
        cache: false,
        memoryCache: false,
        error: error.message
      };
    }
  }
}

// Create singleton instance
const cacheMiddleware = new CacheMiddleware();

module.exports = cacheMiddleware;