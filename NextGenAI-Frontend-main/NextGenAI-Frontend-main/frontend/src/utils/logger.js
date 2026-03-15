/**
 * Structured frontend logging utility
 * Environment-aware: logs in dev, silent in production (except critical)
 * Automatically redacts sensitive fields from logged objects.
 */

const isDevelopment = import.meta.env.MODE === 'development';

const SENSITIVE_KEYS = new Set([
  'password',
  'confirm_password',
  'token',
  'access_token',
  'refresh_token',
  'csrf_token',
  'secret',
  'authorization',
  'x-csrftoken',
  'api_key',
  'apiKey',
  'card_number',
  'cvv',
  'ssn',
]);

/**
 * Deep-clone an object, replacing sensitive key values with '[REDACTED]'.
 * Non-object arguments are returned as-is.
 */
const redact = (arg) => {
  if (arg === null || typeof arg !== 'object') return arg;

  // Handle arrays
  if (Array.isArray(arg)) return arg.map(redact);

  const sanitized = {};
  for (const [key, value] of Object.entries(arg)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = redact(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
};

const sanitizeArgs = (args) => args.map(redact);

const formatEntry = (level, args) => {
  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [${level}]`;
  const safe = sanitizeArgs(args);
  return safe.length > 0 ? [prefix, ...safe] : [prefix];
};

export const logger = {
  log: (...args) => {
    if (isDevelopment) {
      console.log(...formatEntry('LOG', args));
    }
  },

  info: (...args) => {
    if (isDevelopment) {
      console.info(...formatEntry('INFO', args));
    }
  },

  warn: (...args) => {
    if (isDevelopment) {
      console.warn(...formatEntry('WARN', args));
    }
  },

  error: (...args) => {
    if (isDevelopment) {
      console.error(...formatEntry('ERROR', args));
    }
  },

  /** Always logs, including in production - for critical failures */
  critical: (...args) => {
    console.error(...formatEntry('CRITICAL', args));
  },
};

export default logger;
