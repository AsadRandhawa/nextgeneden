import { post, get, API_BASE_URL } from './client';
import { setCSRFToken, clearCSRFToken } from '../utils/csrf';

const AUTH_ENDPOINTS = {
  register: '/auth/register',
  verify: '/auth/verify',
  resendCode: '/auth/resend-code',
  login: '/auth/login',
  me: '/auth/me',
  logout: '/auth/logout',
  sessions: '/auth/sessions',
};

/**
 * Register a new user
 * @param {object} userData - { username, email, password }
 * @returns {Promise<object>} - { message, email, expires_in_minutes }
 */
export const registerUser = async (userData) => {
  return await post(AUTH_ENDPOINTS.register, {
    username: userData.username,
    email: userData.email,
    password: userData.password,
  });
};

/**
 * Verify email with code
 * @param {object} verifyData - { email, code }
 * @returns {Promise<object>} - User data
 */
export const verifyCode = async (verifyData) => {
  return await post(AUTH_ENDPOINTS.verify, {
    email: verifyData.email,
    code: verifyData.code,
  });
};

/**
 * Resend verification code
 * @param {object} resendData - { email }
 * @returns {Promise<object>} - { message, email, expires_in_minutes }
 */
export const resendCode = async (resendData) => {
  return await post(AUTH_ENDPOINTS.resendCode, {
    email: resendData.email,
  });
};


/**
 * Login user
 * @param {object} credentials - { email, password }
 * @returns {Promise<object>} - { access_token, token_type }
 */
export const loginUser = async (credentials) => {
  try {
    // FastAPI OAuth2PasswordRequestForm expects form data
    const formData = new URLSearchParams();
    formData.append('username', credentials.email);
    formData.append('password', credentials.password);

    const response = await fetch(`${API_BASE_URL}${AUTH_ENDPOINTS.login}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData,
      credentials: 'include',
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: 'Login failed' }));
      throw {
        status: response.status,
        statusText: response.statusText,
        message: errorData.detail || 'Login failed',
        data: errorData,
      };
    }

    const data = await response.json();

    // Extract CSRF token from response body (backend sends it after login)
    if (data.csrf_token) {
      setCSRFToken(data.csrf_token);
    }

    return data;
  } catch (error) {
    if (error.status) {
      throw error;
    }
    throw {
      status: 0,
      statusText: 'Network Error',
      message: 'Unable to connect to the server. Please check your connection.',
      error: error.message,
    };
  }
};


/**
 * Get current user info and extract CSRF token from response
 * Backend's /auth/me endpoint returns csrf_token in response body
 * @returns {Promise<object>} - User data with csrf_token
 */
export const getCurrentUser = async (options = {}) => {
  const response = await get(AUTH_ENDPOINTS.me, options);

  // Extract CSRF token from response body
  if (response.csrf_token) {
    setCSRFToken(response.csrf_token);
  }

  return response;
};

/**
 * Logout user
 * @returns {Promise<object>} - Logout confirmation
 */
export const logoutUser = async () => {
  try {
    const response = await post(AUTH_ENDPOINTS.logout, {});
    clearCSRFToken();
    return response;
  } catch (error) {
    clearCSRFToken();
    throw error;
  }
};

export default {
  registerUser,
  verifyCode,
  resendCode,
  loginUser,
  getCurrentUser,
  logoutUser,
};
