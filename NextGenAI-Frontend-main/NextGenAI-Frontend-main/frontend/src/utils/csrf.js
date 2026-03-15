/**
 * In-memory storage for CSRF token
 * Backend sends csrf_token in response body on login and /auth/me
 * Store it here for use on all state-changing requests
 */
let csrfTokenCache = null;

/**
 * Store CSRF token in memory
 * @param {string} token - CSRF token from server response body
 */
export function setCSRFToken(token) {
  if (token) {
    csrfTokenCache = token;
  }
}

/**
 * Get stored CSRF token
 * @returns {string|null} - CSRF token or null if not available
 */
export function getCSRFToken() {
  return csrfTokenCache;
}

/**
 * Clear CSRF token (on logout)
 */
export function clearCSRFToken() {
  csrfTokenCache = null;
}
