/**
 * Safe JSON utilities to handle JSON operations without throwing errors
 * Prevents JSON parsing/stringifying errors from breaking the application
 */
import logger from './logger';

/**
 * Safely stringify data without throwing errors on circular references or non-serializable values
 * @param {*} data - Data to stringify
 * @param {*} fallback - Fallback value if stringification fails (default: '{}')
 * @param {number} maxDepth - Maximum depth to prevent circular references (default: 10)
 * @returns {string} - JSON string or fallback value
 */
export const safeStringify = (data, fallback = '{}', maxDepth = 10) => {
  try {
    // Check for null/undefined
    if (data === null || data === undefined) {
      return JSON.stringify(data);
    }

    // Handle primitive types
    if (typeof data !== 'object') {
      return JSON.stringify(data);
    }

    // Track visited objects to detect circular references
    const seen = new WeakSet();
    let depth = 0;

    const replacer = (key, value) => {
      // Check depth to prevent infinite recursion
      if (depth > maxDepth) {
        return '[Max Depth Reached]';
      }

      // Handle null
      if (value === null) {
        return value;
      }

      // Handle primitive types
      if (typeof value !== 'object') {
        // Filter out functions and undefined
        if (typeof value === 'function' || value === undefined) {
          return undefined;
        }
        return value;
      }

      // Detect circular references
      if (seen.has(value)) {
        return '[Circular Reference]';
      }

      // Mark as seen
      seen.add(value);
      depth++;

      // Handle dates
      if (value instanceof Date) {
        return value.toISOString();
      }

      // Handle arrays and objects
      return value;
    };

    return JSON.stringify(data, replacer);
  } catch (error) {
    logger.error('Failed to stringify data:', error);
    
    // Try a simpler stringification
    try {
      return JSON.stringify({
        error: 'Serialization failed',
        type: typeof data,
        message: error.message
      });
    } catch {
      return fallback;
    }
  }
};

/**
 * Safely parse JSON string without throwing errors
 * @param {string} jsonString - JSON string to parse
 * @param {*} fallback - Fallback value if parsing fails (default: null)
 * @returns {*} - Parsed object or fallback value
 */
export const safeParse = (jsonString, fallback = null) => {
  try {
    if (typeof jsonString !== 'string') {
      return fallback;
    }
    return JSON.parse(jsonString);
  } catch (error) {
    logger.error('Failed to parse JSON:', error);
    return fallback;
  }
};

/**
 * Clean data to ensure it's JSON-serializable
 * Removes functions, symbols, and circular references
 * @param {*} data - Data to clean
 * @returns {*} - Cleaned data
 */
export const cleanForJSON = (data) => {
  if (data === null || data === undefined) {
    return data;
  }

  if (typeof data !== 'object') {
    // Filter out non-serializable primitives
    if (typeof data === 'function' || typeof data === 'symbol') {
      return undefined;
    }
    return data;
  }

  // Handle dates
  if (data instanceof Date) {
    return data.toISOString();
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data
      .map(item => cleanForJSON(item))
      .filter(item => item !== undefined);
  }

  // Handle objects
  const cleaned = {};
  const seen = new WeakSet();
  seen.add(data);

  for (const [key, value] of Object.entries(data)) {
    // Skip functions and symbols
    if (typeof value === 'function' || typeof value === 'symbol') {
      continue;
    }

    // Skip undefined
    if (value === undefined) {
      continue;
    }

    // Handle nested objects
    if (value !== null && typeof value === 'object') {
      // Skip circular references
      if (seen.has(value)) {
        continue;
      }
      cleaned[key] = cleanForJSON(value);
    } else {
      cleaned[key] = value;
    }
  }

  return cleaned;
};

export default {
  safeStringify,
  safeParse,
  cleanForJSON,
};
