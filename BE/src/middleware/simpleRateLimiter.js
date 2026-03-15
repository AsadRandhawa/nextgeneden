const fs = require('fs');
const path = require('path');

class SimpleRateLimitStore {
  constructor() {
    this.dataFile = path.join(__dirname, '../../rate-limit-data.json');
    this.data = this.loadData();
    this.windowMs = undefined; // will be set in init by express-rate-limit
    
    // Clean up expired entries every minute
    setInterval(() => {
      this.cleanup();
    }, 60 * 1000);
  }

  // Called by express-rate-limit with options like windowMs and max
  init(options = {}) {
    this.windowMs = options.windowMs;
  }

  loadData() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const fileData = fs.readFileSync(this.dataFile, 'utf8');
        return JSON.parse(fileData);
      }
    } catch (error) {
      console.error('Error loading rate limit data:', error);
    }
    return {};
  }

  saveData() {
    try {
      fs.writeFileSync(this.dataFile, JSON.stringify(this.data, null, 2));
    } catch (error) {
      console.error('Error saving rate limit data:', error);
    }
  }

  cleanup() {
    const now = Date.now();
    let hasChanges = false;
    
    for (const key in this.data) {
      if (this.data[key].resetTime && now > this.data[key].resetTime) {
        delete this.data[key];
        hasChanges = true;
      }
    }
    
    if (hasChanges) {
      this.saveData();
    }
  }

  async get(key) {
    console.log('🔍 RATE LIMITER GET - Key:', key, 'Type:', typeof key);
    // Convert key to string to handle object keys - use a safe method
    let keyStr;
    if (typeof key === 'string') {
      keyStr = key;
    } else if (key && typeof key === 'object') {
      // For objects, try to extract meaningful properties
      keyStr = key.ip || key.remoteAddress || key.toString() || 'unknown';
    } else {
      keyStr = String(key);
    }
    console.log('🔍 RATE LIMITER GET - Key String:', keyStr);
    
    const entry = this.data[keyStr];
    console.log('🔍 RATE LIMITER GET - Entry:', entry);
    
    if (!entry) {
      console.log('🔍 RATE LIMITER GET - No entry found, returning 0 hits');
      return { totalHits: 0, resetTime: null };
    }
    
    const now = Date.now();
    console.log('🔍 RATE LIMITER GET - Current time:', now, 'Reset time:', entry.resetTime);
    
    if (entry.resetTime && now > entry.resetTime) {
      console.log('🔍 RATE LIMITER GET - Entry expired, deleting and returning 0 hits');
      delete this.data[keyStr];
      this.saveData();
      return { totalHits: 0, resetTime: null };
    }
    
    const result = { totalHits: entry.attempts, resetTime: entry.resetTime ? new Date(entry.resetTime) : null };
    console.log('🔍 RATE LIMITER GET - Returning:', result);
    return result;
  }

  async increment(key, windowMs) {
    const effectiveWindowMs = typeof windowMs === 'number' ? windowMs : this.windowMs;
    console.log('📈 RATE LIMITER INCREMENT - Key:', key, 'WindowMs:', windowMs, 'Effective:', effectiveWindowMs);
    // Convert key to string to handle object keys - use a safe method
    let keyStr;
    if (typeof key === 'string') {
      keyStr = key;
    } else if (key && typeof key === 'object') {
      // For objects, try to extract meaningful properties
      keyStr = key.ip || key.remoteAddress || key.toString() || 'unknown';
    } else {
      keyStr = String(key);
    }
    console.log('📈 RATE LIMITER INCREMENT - Key String:', keyStr);
    
    const now = Date.now();
    // Use a fixed window: first hit sets the resetTime and it remains constant
    // until it expires, rather than sliding on each subsequent hit.
    let resetTime = now + (effectiveWindowMs || 0);
    console.log('📈 RATE LIMITER INCREMENT - Now:', now, 'Reset time:', resetTime);
    
    const existing = this.data[keyStr];
    if (!existing) {
      console.log('📈 RATE LIMITER INCREMENT - Creating new entry');
      this.data[keyStr] = { attempts: 1, resetTime };
    } else {
      // If expired, reset attempts and window
      if (existing.resetTime && now > existing.resetTime) {
        console.log('📈 RATE LIMITER INCREMENT - Existing entry expired, resetting');
        resetTime = now + (effectiveWindowMs || 0);
        this.data[keyStr] = { attempts: 1, resetTime };
      } else {
        console.log('📈 RATE LIMITER INCREMENT - Updating existing entry, current attempts:', existing.attempts);
        this.data[keyStr].attempts = existing.attempts + 1;
        // keep original resetTime to avoid sliding window
        if (typeof existing.resetTime === 'number') {
          resetTime = existing.resetTime;
        }
      }
    }
    
    console.log('📈 RATE LIMITER INCREMENT - New attempts:', this.data[keyStr].attempts);
    this.saveData();
    
    const result = {
      totalHits: this.data[keyStr].attempts,
      resetTime: typeof resetTime === 'number' ? new Date(resetTime) : resetTime
    };
    console.log('📈 RATE LIMITER INCREMENT - Returning:', result);
    return result;
  }

  async decrement(key) {
    let keyStr;
    if (typeof key === 'string') {
      keyStr = key;
    } else if (key && typeof key === 'object') {
      keyStr = key.ip || key.remoteAddress || key.toString() || 'unknown';
    } else {
      keyStr = String(key);
    }
    if (this.data[keyStr]) {
      this.data[keyStr].attempts = Math.max(this.data[keyStr].attempts - 1, 0);
      this.saveData();
    }
  }

  async delete(key) {
    let keyStr;
    if (typeof key === 'string') {
      keyStr = key;
    } else if (key && typeof key === 'object') {
      keyStr = key.ip || key.remoteAddress || key.toString() || 'unknown';
    } else {
      keyStr = String(key);
    }
    if (this.data[keyStr]) {
      delete this.data[keyStr];
      this.saveData();
    }
  }

  async resetKey(key) {
    let keyStr;
    if (typeof key === 'string') {
      keyStr = key;
    } else if (key && typeof key === 'object') {
      keyStr = key.ip || key.remoteAddress || key.toString() || 'unknown';
    } else {
      keyStr = String(key);
    }
    delete this.data[keyStr];
    this.saveData();
  }

  async shutdown() {
    // No cleanup needed for file-based store
  }
}

module.exports = SimpleRateLimitStore;
