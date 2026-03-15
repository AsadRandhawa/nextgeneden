import { toast } from 'react-toastify';
import logger from '../utils/logger';
import { getCSRFToken } from '../utils/csrf';
import { safeStringify, cleanForJSON } from '../utils/safeJSON';

// Methods that require CSRF protection
const MUTATING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

// Endpoints exempt from CSRF (public auth routes, Stripe webhook)
const CSRF_EXEMPT_URLS = [
  '/auth/register',
  '/auth/verify',
  '/auth/resend-code',
  '/auth/login',
  '/payment/webhook',
];

function isCSRFExempt(url) {
  return CSRF_EXEMPT_URLS.some((exempt) => url.includes(exempt));
}

// Use empty string for relative URLs (proxy will forward to backend)
export const API_BASE_URL = import.meta.env.VITE_API_URL || '';

const AUTH_EXPIRED_STATUSES = new Set([401, 419, 440]);

const handleSessionExpired = () => {
  if (typeof window !== 'undefined') {
    const currentPath = window.location.pathname;
    if (currentPath !== '/login') {
      window.location.replace('/login');
    }
  }
};

/** Default request timeout in milliseconds */
const DEFAULT_TIMEOUT = 30_000;

/**
 * Make an API request with automatic token injection
 * @param {string} endpoint - API endpoint (e.g., '/auth/register')
 * @param {object} options - Fetch options (method, body, etc.)
 * @param {number} [options.timeout] - Request timeout in ms (default: 30s)
 * @returns {Promise} - Response data or throws error
 */
const apiRequest = async (endpoint, options = {}) => {
  const url = `${API_BASE_URL}${endpoint}`;
  const isSilent = options.silent === true;
  const method = (options.method || 'GET').toUpperCase();
  const timeout = options.timeout || DEFAULT_TIMEOUT;

  // Set up abort controller for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  // Handle headers
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Attach CSRF token on mutating requests to non-exempt endpoints
  if (MUTATING_METHODS.includes(method) && !isCSRFExempt(url)) {
    const csrfToken = getCSRFToken();
    if (csrfToken) {
      headers['x-csrftoken'] = csrfToken;
    } else {
      logger.warn(`CSRF token missing for ${method} ${endpoint} - request may fail`);
    }
  }

  // If body is FormData, delete Content-Type to let browser set boundary
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  // Merge abort signal — honour caller's signal AND our timeout
  const externalSignal = options.signal;
  if (externalSignal) {
    externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  const config = {
    ...options,
    headers,
    credentials: options.credentials || 'include',
    signal: controller.signal,
  };

  try {
    const response = await fetch(url, config);

    // Parse response body
    let data;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    // Handle error responses
    if (!response.ok) {
      if (!isSilent) {
        logger.error(`API Error ${response.status} on ${endpoint}:`, {
          status: response.status,
          statusText: response.statusText,
          message: data?.detail || data?.message || 'Unknown error',
          data,
        });
      }

      // Extract a user-friendly message
      let errorMessage = 'An error occurred';
      if (data?.detail) {
        if (typeof data.detail === 'object') {
          errorMessage = data.detail.message || data.detail.msg || safeStringify(data.detail, 'Error details unavailable');
        } else {
          errorMessage = data.detail;
        }
      } else if (data?.message) {
        errorMessage = data.message;
      } else if (typeof data === 'string' && data.length < 100) {
        errorMessage = data;
      }

      const error = {
        status: response.status,
        statusText: response.statusText,
        message: errorMessage,
        data,
      };

      // Redirect on session expiration
      if (AUTH_EXPIRED_STATUSES.has(response.status)) {
        handleSessionExpired();
      }

      // Show toast for 403 (Forbidden/Credits/CSRF) errors
      if (response.status === 403 && !isSilent) {
        if (typeof errorMessage === 'string' && errorMessage.toLowerCase().includes('csrf')) {
          logger.error('CSRF verification failed — token may be missing or expired');
        }
        toast.error(errorMessage, {
          toastId: 'credits-error', // Prevent duplicate toasts
        });
      }

      throw error;
    }

    return data;
  } catch (error) {
    // Handle network errors or other exceptions
    if (error.status) {
      // This is an API error (already processed above)
      throw error;
    }
    // Timeout (AbortError from our controller)
    if (error.name === 'AbortError') {
      throw {
        status: 0,
        statusText: 'Timeout',
        message: `Request to ${endpoint} timed out after ${timeout / 1000}s. Please try again.`,
        error: error.message,
      };
    }

    // Network error or other exception
    throw {
      status: 0,
      statusText: 'Network Error',
      message: 'Unable to connect to the server. Please check your internet connection and try again.',
      error: error.message,
    };
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * GET request
 */
export const get = (endpoint, options = {}) => {
  return apiRequest(endpoint, { ...options, method: 'GET' });
};

/**
 * POST request
 */
export const post = (endpoint, data, options = {}) => {
  try {
    // Clean data to ensure it's JSON-serializable
    const cleanedData = cleanForJSON(data);
    return apiRequest(endpoint, {
      ...options,
      method: 'POST',
      body: safeStringify(cleanedData, '{}'),
    });
  } catch (error) {
    logger.error('Failed to serialize POST data:', error);
    return Promise.reject({
      status: 0,
      statusText: 'Serialization Error',
      message: 'Invalid data format. Please check your input and try again.',
      error: error.message,
    });
  }
};

/**
 * PUT request
 */
export const put = (endpoint, data, options = {}) => {
  try {
    // Clean data to ensure it's JSON-serializable
    const cleanedData = cleanForJSON(data);
    return apiRequest(endpoint, {
      ...options,
      method: 'PUT',
      body: safeStringify(cleanedData, '{}'),
    });
  } catch (error) {
    logger.error('Failed to serialize PUT data:', error);
    return Promise.reject({
      status: 0,
      statusText: 'Serialization Error',
      message: 'Invalid data format. Please check your input and try again.',
      error: error.message,
    });
  }
};

/**
 * DELETE request
 */
export const del = (endpoint, options = {}) => {
  return apiRequest(endpoint, { ...options, method: 'DELETE' });
};

export const postForm = (endpoint, formData, options = {}) => {
  return apiRequest(endpoint, {
    ...options,
    method: 'POST',
    body: formData,
  });
};

export default {
  get,
  post,
  put,
  delete: del,
  postForm,
};

