const redis = require('redis');

class RedisClient {
  constructor() {
    this.client = null;
    this.isConnected = false;
    this.retryAttempts = 0;
    this.maxRetries = 5;
  }

  async connect() {
    try {
      // Create Redis client
      this.client = redis.createClient({
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        db: process.env.REDIS_DB || 0,
        retry_strategy: (options) => {
          if (options.error && options.error.code === 'ECONNREFUSED') {
            console.log('❌ Redis server connection refused');
            return new Error('Redis server connection refused');
          }
          if (options.total_retry_time > 1000 * 60 * 60) {
            console.log('❌ Redis retry time exhausted');
            return new Error('Retry time exhausted');
          }
          if (options.attempt > this.maxRetries) {
            console.log('❌ Redis max retry attempts reached');
            return undefined;
          }
          // Exponential backoff
          return Math.min(options.attempt * 100, 3000);
        }
      });

      // Event listeners
      this.client.on('connect', () => {
        console.log('🔄 Connecting to Redis...');
      });

      this.client.on('ready', () => {
        console.log('✅ Redis connected and ready');
        this.isConnected = true;
        this.retryAttempts = 0;
      });

      this.client.on('error', (error) => {
        console.error('❌ Redis error:', error.message);
        this.isConnected = false;
      });

      this.client.on('end', () => {
        console.log('🔌 Redis connection closed');
        this.isConnected = false;
      });

      this.client.on('reconnecting', () => {
        this.retryAttempts++;
        console.log(`🔄 Redis reconnecting... (attempt ${this.retryAttempts})`);
      });

      // Connect to Redis
      await this.client.connect();
      
    } catch (error) {
      console.error('❌ Failed to connect to Redis:', error.message);
      console.log('⚠️  Continuing without Redis cache...');
      this.isConnected = false;
    }
  }

  async disconnect() {
    if (this.client && this.isConnected) {
      try {
        await this.client.quit();
        console.log('✅ Redis disconnected gracefully');
      } catch (error) {
        console.error('❌ Error disconnecting from Redis:', error.message);
      }
    }
  }

  // Cache operations
  async get(key) {
    if (!this.isConnected || !this.client) {
      return null;
    }

    try {
      const value = await this.client.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error('❌ Redis GET error:', error.message);
      return null;
    }
  }

  async set(key, value, ttlSeconds = 300) {
    if (!this.isConnected || !this.client) {
      return false;
    }

    try {
      const serializedValue = JSON.stringify(value);
      await this.client.setEx(key, ttlSeconds, serializedValue);
      return true;
    } catch (error) {
      console.error('❌ Redis SET error:', error.message);
      return false;
    }
  }

  async del(key) {
    if (!this.isConnected || !this.client) {
      return false;
    }

    try {
      await this.client.del(key);
      return true;
    } catch (error) {
      console.error('❌ Redis DEL error:', error.message);
      return false;
    }
  }

  async exists(key) {
    if (!this.isConnected || !this.client) {
      return false;
    }

    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      console.error('❌ Redis EXISTS error:', error.message);
      return false;
    }
  }

  async flushAll() {
    if (!this.isConnected || !this.client) {
      return false;
    }

    try {
      await this.client.flushAll();
      console.log('🗑️  Redis cache cleared');
      return true;
    } catch (error) {
      console.error('❌ Redis FLUSHALL error:', error.message);
      return false;
    }
  }

  // Pattern-based operations
  async keys(pattern) {
    if (!this.isConnected || !this.client) {
      return [];
    }

    try {
      return await this.client.keys(pattern);
    } catch (error) {
      console.error('❌ Redis KEYS error:', error.message);
      return [];
    }
  }

  async deletePattern(pattern) {
    if (!this.isConnected || !this.client) {
      return false;
    }

    try {
      const keys = await this.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(keys);
        console.log(`🗑️  Deleted ${keys.length} keys matching pattern: ${pattern}`);
      }
      return true;
    } catch (error) {
      console.error('❌ Redis DELETE PATTERN error:', error.message);
      return false;
    }
  }

  // Hash operations
  async hget(key, field) {
    if (!this.isConnected || !this.client) {
      return null;
    }

    try {
      const value = await this.client.hGet(key, field);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error('❌ Redis HGET error:', error.message);
      return null;
    }
  }

  async hset(key, field, value, ttlSeconds = 300) {
    if (!this.isConnected || !this.client) {
      return false;
    }

    try {
      const serializedValue = JSON.stringify(value);
      await this.client.hSet(key, field, serializedValue);
      
      // Set TTL on the hash key
      await this.client.expire(key, ttlSeconds);
      return true;
    } catch (error) {
      console.error('❌ Redis HSET error:', error.message);
      return false;
    }
  }

  async hgetall(key) {
    if (!this.isConnected || !this.client) {
      return {};
    }

    try {
      const hash = await this.client.hGetAll(key);
      const result = {};
      
      for (const [field, value] of Object.entries(hash)) {
        try {
          result[field] = JSON.parse(value);
        } catch {
          result[field] = value;
        }
      }
      
      return result;
    } catch (error) {
      console.error('❌ Redis HGETALL error:', error.message);
      return {};
    }
  }

  // List operations
  async lpush(key, value) {
    if (!this.isConnected || !this.client) {
      return false;
    }

    try {
      const serializedValue = JSON.stringify(value);
      await this.client.lPush(key, serializedValue);
      return true;
    } catch (error) {
      console.error('❌ Redis LPUSH error:', error.message);
      return false;
    }
  }

  async lrange(key, start = 0, stop = -1) {
    if (!this.isConnected || !this.client) {
      return [];
    }

    try {
      const values = await this.client.lRange(key, start, stop);
      return values.map(value => {
        try {
          return JSON.parse(value);
        } catch {
          return value;
        }
      });
    } catch (error) {
      console.error('❌ Redis LRANGE error:', error.message);
      return [];
    }
  }

  // Set operations
  async sadd(key, member) {
    if (!this.isConnected || !this.client) {
      return false;
    }

    try {
      await this.client.sAdd(key, JSON.stringify(member));
      return true;
    } catch (error) {
      console.error('❌ Redis SADD error:', error.message);
      return false;
    }
  }

  async smembers(key) {
    if (!this.isConnected || !this.client) {
      return [];
    }

    try {
      const members = await this.client.sMembers(key);
      return members.map(member => {
        try {
          return JSON.parse(member);
        } catch {
          return member;
        }
      });
    } catch (error) {
      console.error('❌ Redis SMEMBERS error:', error.message);
      return [];
    }
  }

  // Utility methods
  generateKey(prefix, ...parts) {
    return `${prefix}:${parts.join(':')}`;
  }

  // Cache key generators for hotel booking system
  hotelCacheKey(hotelId) {
    return this.generateKey('hotel', hotelId);
  }

  hotelSearchCacheKey(filters) {
    const filterString = Object.entries(filters)
      .sort()
      .map(([key, value]) => `${key}:${value}`)
      .join('|');
    return this.generateKey('hotel_search', filterString);
  }

  roomCacheKey(roomId) {
    return this.generateKey('room', roomId);
  }

  roomAvailabilityCacheKey(roomId, checkIn, checkOut) {
    return this.generateKey('room_availability', roomId, checkIn, checkOut);
  }

  bookingCacheKey(bookingId) {
    return this.generateKey('booking', bookingId);
  }

  userBookingsCacheKey(email) {
    return this.generateKey('user_bookings', email);
  }

  // Health check
  async ping() {
    if (!this.isConnected || !this.client) {
      return false;
    }

    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch (error) {
      console.error('❌ Redis PING error:', error.message);
      return false;
    }
  }

  // Get connection status
  getStatus() {
    return {
      connected: this.isConnected,
      retryAttempts: this.retryAttempts,
      maxRetries: this.maxRetries
    };
  }
}

// Create singleton instance
const redisClient = new RedisClient();

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🔄 Shutting down Redis connection...');
  await redisClient.disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🔄 Shutting down Redis connection...');
  await redisClient.disconnect();
  process.exit(0);
});

module.exports = redisClient;