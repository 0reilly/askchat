import { Request, Response, NextFunction } from 'express';

// Simple in-memory rate limiting
const requestCounts = new Map<string, { count: number; resetTime: number }>();

interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  keyGenerator?: (req: Request) => string; // Function to generate rate limit key
}

export const createRateLimiter = (config: RateLimitConfig) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = config.keyGenerator ? config.keyGenerator(req) : req.ip;
    
    // Get current request count for this key
    const current = requestCounts.get(key);
    
    if (!current || now > current.resetTime) {
      // First request or window expired, start new window
      requestCounts.set(key, {
        count: 1,
        resetTime: now + config.windowMs
      });
      next();
    } else if (current.count < config.maxRequests) {
      // Within limit, increment count
      current.count++;
      next();
    } else {
      // Rate limit exceeded
      console.log(`[RateLimit] Rate limit exceeded for ${key}: ${current.count}/${config.maxRequests} requests in ${config.windowMs}ms`);
      res.status(429).json({
        error: 'Too many requests',
        message: `Rate limit exceeded. Please try again in ${Math.ceil((current.resetTime - now) / 1000)} seconds.`,
        retryAfter: Math.ceil((current.resetTime - now) / 1000)
      });
    }
  };
};

// Rate limiters for different endpoints
export const chatRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 30, // 30 requests per minute
  keyGenerator: (req) => {
    // Use user ID if available, otherwise use IP
    const userId = (req.user as any)?._id;
    return userId ? `user:${userId}` : `ip:${req.ip}`;
  }
});

export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100, // 100 requests per minute
  keyGenerator: (req) => {
    const userId = (req.user as any)?._id;
    return userId ? `user:${userId}` : `ip:${req.ip}`;
  }
});

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of requestCounts.entries()) {
    if (now > value.resetTime) {
      requestCounts.delete(key);
    }
  }
}, 60 * 1000); // Clean up every minute
