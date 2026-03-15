const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = require('express-rate-limit');
const SimpleRateLimitStore = require('./simpleRateLimiter');

// Create simple file-based store instance and export it for resets
const store = new SimpleRateLimitStore();

// Rate limiter for login attempts: 3 attempts in 5 minutes per IP
const loginLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 3, // 3 attempts
  store: store, // Use simple file-based store for persistence
  message: { 
    error: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many login attempts, try again in 5 minutes' 
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Only count failed requests (>= 400). Successful logins won't increase the counter
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode < 400,
  keyGenerator: (req) => {
    // Use ipKeyGenerator helper for proper IPv6 handling
    const key = ipKeyGenerator(req);
    console.log('🔑 RATE LIMITER KEY GENERATOR - Generated key:', key, 'Type:', typeof key);
    return key;
  },
  handler: (req, res) => {
    console.log('🚫 RATE LIMITER HANDLER - Rate limit exceeded!');
    res.status(429).json({
      error: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many login attempts, try again in 5 minutes'
    });
  }
});

// General API rate limiter for other endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per 15 minutes
  message: { 
    error: 'API_RATE_LIMIT_EXCEEDED',
    message: 'Too many requests, try again later' 
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = { loginLimiter, apiLimiter, store };
