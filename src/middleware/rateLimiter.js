const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const redisClient = require('../config/redis');

/**
 * Rate Limiting Middleware for Hotel Booking Platform
 * Protects against abuse and ensures fair usage
 */

class RateLimiterConfig {
  constructor() {
    this.store = null;
    this.initializeStore();
  }

  async initializeStore() {
    try {
      // Use Redis store if available, otherwise fall back to memory store
      if (redisClient.isConnected) {
        this.store = new RedisStore({
          sendCommand: (...args) => redisClient.client.sendCommand(args),
        });
        console.log('✅ Rate limiter using Redis store');
      } else {
        console.log('⚠️  Rate limiter using memory store (Redis unavailable)');
      }
    } catch (error) {
      console.error('❌ Error initializing rate limiter store:', error.message);
    }
  }

  // Default rate limit configuration
  getDefaultConfig() {
    return {
      store: this.store,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          message: 'Too many requests, please try again later',
          code: 'RATE_LIMIT_EXCEEDED'
        }
      },
      handler: (req, res) => {
        console.log(`🚫 Rate limit exceeded for IP: ${req.ip}, Path: ${req.path}`);
        res.status(429).json({
          success: false,
          error: {
            message: 'Too many requests, please try again later',
            code: 'RATE_LIMIT_EXCEEDED',
            retryAfter: Math.round(req.rateLimit.resetTime / 1000)
          }
        });
      },
      skip: (req) => {
        // Skip rate limiting for health checks
        return req.path === '/health';
      }
    };
  }

  // General API rate limiter - 100 requests per 15 minutes
  general() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100,
      message: {
        success: false,
        error: {
          message: 'Too many API requests, please try again in 15 minutes',
          code: 'GENERAL_RATE_LIMIT'
        }
      }
    });
  }

  // Strict rate limiter for sensitive operations - 10 requests per 15 minutes
  strict() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 10,
      message: {
        success: false,
        error: {
          message: 'Too many requests for this operation, please try again in 15 minutes',
          code: 'STRICT_RATE_LIMIT'
        }
      }
    });
  }

  // Booking creation rate limiter - 5 bookings per hour per IP
  booking() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 60 * 60 * 1000, // 1 hour
      max: 5,
      message: {
        success: false,
        error: {
          message: 'Too many booking attempts, please try again in 1 hour',
          code: 'BOOKING_RATE_LIMIT'
        }
      },
      keyGenerator: (req) => {
        // Rate limit by IP and email combination for bookings
        const email = req.body?.guestEmail || 'anonymous';
        return `booking:${req.ip}:${email}`;
      }
    });
  }

  // Search rate limiter - 50 searches per 5 minutes
  search() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 5 * 60 * 1000, // 5 minutes
      max: 50,
      message: {
        success: false,
        error: {
          message: 'Too many search requests, please try again in 5 minutes',
          code: 'SEARCH_RATE_LIMIT'
        }
      }
    });
  }

  // Hotel/Room creation rate limiter - 20 creations per hour
  creation() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 60 * 60 * 1000, // 1 hour
      max: 20,
      message: {
        success: false,
        error: {
          message: 'Too many creation requests, please try again in 1 hour',
          code: 'CREATION_RATE_LIMIT'
        }
      }
    });
  }

  // Availability check rate limiter - 100 checks per 10 minutes
  availability() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 10 * 60 * 1000, // 10 minutes
      max: 100,
      message: {
        success: false,
        error: {
          message: 'Too many availability checks, please try again in 10 minutes',
          code: 'AVAILABILITY_RATE_LIMIT'
        }
      }
    });
  }

  // User-specific rate limiter (by email) - 30 requests per 10 minutes
  userSpecific() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 10 * 60 * 1000, // 10 minutes
      max: 30,
      keyGenerator: (req) => {
        // Extract email from various sources
        const email = req.body?.guestEmail || 
                     req.params?.email || 
                     req.query?.email || 
                     req.ip;
        return `user:${email}`;
      },
      message: {
        success: false,
        error: {
          message: 'Too many requests for this user, please try again in 10 minutes',
          code: 'USER_RATE_LIMIT'
        }
      }
    });
  }

  // Burst protection - 20 requests per minute
  burst() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 60 * 1000, // 1 minute
      max: 20,
      message: {
        success: false,
        error: {
          message: 'Request rate too high, please slow down',
          code: 'BURST_RATE_LIMIT'
        }
      }
    });
  }

  // Progressive rate limiter - increases limits for trusted IPs
  progressive() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: (req) => {
        // Check if IP has been well-behaved (implement your logic)
        const trustScore = this.getTrustScore(req.ip);
        
        if (trustScore >= 0.8) return 200; // High trust
        if (trustScore >= 0.6) return 150; // Medium trust
        if (trustScore >= 0.4) return 100; // Low trust
        return 50; // New/untrusted IP
      },
      message: {
        success: false,
        error: {
          message: 'Rate limit exceeded based on usage pattern',
          code: 'PROGRESSIVE_RATE_LIMIT'
        }
      }
    });
  }

  // Custom rate limiter factory
  custom(options = {}) {
    const {
      windowMs = 15 * 60 * 1000,
      max = 100,
      message = 'Rate limit exceeded',
      keyGenerator = null,
      skipSuccessfulRequests = false,
      skipFailedRequests = false
    } = options;

    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs,
      max,
      keyGenerator,
      skipSuccessfulRequests,
      skipFailedRequests,
      message: {
        success: false,
        error: {
          message,
          code: 'CUSTOM_RATE_LIMIT'
        }
      }
    });
  }

  // Trust score calculation (placeholder - implement based on your needs)
  getTrustScore(ip) {
    // This is a placeholder implementation
    // In a real system, you might track:
    // - Historical request patterns
    // - Success/failure rates
    // - Time since first seen
    // - Geographic location
    // - User agent consistency
    
    // For now, return a random score between 0.3 and 0.9
    return 0.3 + Math.random() * 0.6;
  }

  // Rate limit bypass for specific conditions
  createBypassMiddleware(condition) {
    return (req, res, next) => {
      if (condition(req)) {
        // Skip rate limiting
        req.skipRateLimit = true;
      }
      next();
    };
  }

  // Whitelist middleware
  whitelist(ips = []) {
    return this.createBypassMiddleware((req) => {
      return ips.includes(req.ip) || ips.includes(req.get('X-Forwarded-For'));
    });
  }

  // API key bypass (if you implement API keys)
  apiKeyBypass() {
    return this.createBypassMiddleware((req) => {
      const apiKey = req.get('X-API-Key');
      // Implement your API key validation logic
      return this.isValidApiKey(apiKey);
    });
  }

  // Placeholder for API key validation
  isValidApiKey(apiKey) {
    // Implement your API key validation logic
    const validKeys = process.env.VALID_API_KEYS?.split(',') || [];
    return validKeys.includes(apiKey);
  }

  // Rate limit monitoring middleware
  monitor() {
    return (req, res, next) => {
      // Log rate limit information
      const rateLimitInfo = {
        ip: req.ip,
        path: req.path,
        method: req.method,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString()
      };

      // Add rate limit headers to response
      res.on('finish', () => {
        if (res.getHeader('X-RateLimit-Remaining') !== undefined) {
          console.log(`📊 Rate Limit Info:`, {
            ...rateLimitInfo,
            remaining: res.getHeader('X-RateLimit-Remaining'),
            limit: res.getHeader('X-RateLimit-Limit'),
            resetTime: res.getHeader('X-RateLimit-Reset')
          });
        }
      });

      next();
    };
  }

  // Dynamic rate limiting based on server load
  adaptive() {
    return rateLimit({
      ...this.getDefaultConfig(),
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: (req) => {
        // Adjust limits based on server metrics
        const cpuUsage = process.cpuUsage();
        const memoryUsage = process.memoryUsage();
        
        // Simple load-based adjustment
        const memoryPressure = memoryUsage.heapUsed / memoryUsage.heapTotal;
        
        if (memoryPressure > 0.8) return 25;  // High load
        if (memoryPressure > 0.6) return 50;  // Medium load
        if (memoryPressure > 0.4) return 75;  // Low load
        return 100; // Normal load
      },
      message: {
        success: false,
        error: {
          message: 'Server under high load, please try again later',
          code: 'ADAPTIVE_RATE_LIMIT'
        }
      }
    });
  }

  // Get rate limit status for an IP
  async getStatus(ip, windowMs = 15 * 60 * 1000) {
    try {
      if (!this.store || !redisClient.isConnected) {
        return null;
      }

      const key = `rl:${ip}`;
      const current = await redisClient.get(key);
      
      if (!current) {
        return {
          requests: 0,
          resetTime: Date.now() + windowMs
        };
      }

      return current;
    } catch (error) {
      console.error('❌ Error getting rate limit status:', error.message);
      return null;
    }
  }

  // Reset rate limit for an IP
  async reset(ip) {
    try {
      if (!this.store || !redisClient.isConnected) {
        return false;
      }

      const key = `rl:${ip}`;
      await redisClient.del(key);
      console.log(`🔄 Rate limit reset for IP: ${ip}`);
      return true;
    } catch (error) {
      console.error('❌ Error resetting rate limit:', error.message);
      return false;
    }
  }

  // Get rate limit statistics
  async getStats() {
    try {
      if (!redisClient.isConnected) {
        return null;
      }

      const keys = await redisClient.keys('rl:*');
      const stats = {
        totalIPs: keys.length,
        activeIPs: 0,
        topIPs: []
      };

      // Get top IPs by request count
      const ipData = [];
      for (const key of keys.slice(0, 100)) { // Limit to prevent performance issues
        const data = await redisClient.get(key);
        if (data && data.requests) {
          const ip = key.replace('rl:', '');
          ipData.push({ ip, requests: data.requests });
          if (data.requests > 0) stats.activeIPs++;
        }
      }

      stats.topIPs = ipData
        .sort((a, b) => b.requests - a.requests)
        .slice(0, 10);

      return stats;
    } catch (error) {
      console.error('❌ Error getting rate limit stats:', error.message);
      return null;
    }
  }
}

// Create singleton instance
const rateLimiter = new RateLimiterConfig();

module.exports = rateLimiter;