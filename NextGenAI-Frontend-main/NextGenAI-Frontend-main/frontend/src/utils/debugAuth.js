/**
 * Authentication Debugging Utility
 * @deprecated This file is never imported. It can be safely deleted.
 * DEV-ONLY: All functions are no-ops in production to enable tree-shaking.
 *
 * Usage in browser console (dev only):
 * import { runDebugScript } from './utils/debugAuth'
 * runDebugScript()
 */

import logger from './logger';

const isDev = import.meta.env.DEV;

/**
 * Decode JWT token to see its payload
 */
export const decodeJWT = (token) => {
  if (!isDev) return null;
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) throw new Error('Invalid token format');

    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    logger.error('JWT Decode Error:', error.message);
    return null;
  }
};

/**
 * Check token expiration
 */
export const isTokenExpired = (token) => {
  if (!isDev) return true;
  const decoded = decodeJWT(token);
  if (!decoded || !decoded.exp) return true;
  return Date.now() > decoded.exp * 1000;
};

/**
 * Format token for display
 */
export const formatToken = (token) => {
  if (!isDev) return '';
  if (!token) return 'No token';
  if (token.length < 100) return token;
  return token.substring(0, 50) + '...[' + token.length + ' chars]';
};

/**
 * Complete authentication debug script
 */
export const runDebugScript = async () => {
  if (!isDev) {
    logger.warn('Debug script is only available in development mode.');
    return;
  }

  const apiBaseUrl = import.meta.env?.VITE_API_URL || '';

  let authMeOk = false;
  let authMeData = null;

  try {
    const response = await fetch(`${apiBaseUrl}/auth/me`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });

    authMeData = await response.json().catch(() => null);
    if (response.ok) authMeOk = true;
  } catch (err) {
    // Network error
  }

  const role = authMeData?.role ?? null;

  if (role === 'admin') {
    try {
      await fetch(`${apiBaseUrl}/admin/users`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
    } catch (err) {
      // Ignore
    }
  }

  const checks = {
    'Role from API': role !== null,
    'Is Admin': role === 'admin',
    'Auth/Me OK': authMeOk,
    'Has user data': Boolean(authMeData),
  };

  Object.entries(checks).forEach(([check, passed]) => {
    logger.log(`${passed ? '✓' : '✗'} ${check}`);
  });

  const allPassed = Object.values(checks).every((v) => v);
  logger.log(allPassed ? 'ALL CHECKS PASSED!' : 'SOME CHECKS FAILED');
};

/**
 * Quick token check — no-op (role comes from API)
 */
export const checkToken = () => { };

/**
 * Clear auth and logout
 */
export const clearAuth = () => {
  if (!isDev) return;
  fetch(`${import.meta.env?.VITE_API_URL || ''}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  }).catch(() => null);
};

export default {
  decodeJWT,
  isTokenExpired,
  formatToken,
  runDebugScript,
  checkToken,
  clearAuth,
};
