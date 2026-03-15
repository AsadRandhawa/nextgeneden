// Base API configuration

import { apiBaseUrl } from "../constant.js";

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` })
  };
};

export const apiCall = async (endpoint, options = {}) => {
  const {
    timeout = 30000, // 30 second timeout
    maxRetries = 3,
    retryDelay = 1000,
    ...fetchOptions
  } = options;

  const url = `${apiBaseUrl}${endpoint}`;
  const headers = getAuthHeaders();
  
  const config = {
    ...fetchOptions,
    headers: {
      ...headers,
      ...fetchOptions.headers
    },
    credentials: 'include',
    mode: 'cors'
  };

  let lastError;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // Create timeout controller
      const timeoutController = new AbortController();
      const timeoutId = setTimeout(() => timeoutController.abort(), timeout);
      
      // Add abort signal to config
      config.signal = timeoutController.signal;
      
      const response = await fetch(url, config);
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        console.error('API Error:', {
          status: response.status,
          statusText: response.statusText,
          url,
          attempt: attempt + 1
        });
        
        if (response.status === 401) {
          // Token expired or invalid, redirect to login
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          window.location.href = '/';
          throw new Error('Authentication failed');
        }
        
        // Try to parse error response
        let errorData;
        try {
          errorData = await response.json();
        } catch (e) {
          errorData = { message: `API call failed: ${response.status}` };
        }
        
        // Normalize common backend error shapes to a single message field
        const normalizedMessage = (
          (typeof errorData === 'string' && errorData) ||
          errorData.message ||
          errorData.error ||
          (Array.isArray(errorData.errors) && errorData.errors[0]) ||
          `API call failed: ${response.status}`
        );
        // Create error object with response data
        const error = new Error(normalizedMessage);
        error.response = {
          status: response.status,
          data: errorData
        };
        error.attempt = attempt + 1;
        lastError = error;
        
        // Don't retry on client errors (4xx) except 408, 429, 500, 502, 503, 504
        if (response.status >= 400 && response.status < 500 && 
            ![408, 429].includes(response.status)) {
          throw error;
        }
        
        // If this is the last attempt, throw the error
        if (attempt === maxRetries) {
          throw error;
        }
        
        // Wait before retrying with exponential backoff
        const delay = retryDelay * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }

      return response.json();
      
    } catch (error) {
      lastError = error;
      
      // Handle timeout and network errors
      if (error.name === 'AbortError') {
        const timeoutError = new Error(`Request timeout after ${timeout}ms`);
        timeoutError.isTimeout = true;
        timeoutError.attempt = attempt + 1;
        lastError = timeoutError;
      } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
        const networkError = new Error('Network error - please check your connection');
        networkError.isNetworkError = true;
        networkError.attempt = attempt + 1;
        lastError = networkError;
      }
      
      // If this is the last attempt, throw the error
      if (attempt === maxRetries) {
        throw lastError;
      }
      
      // Wait before retrying with exponential backoff
      const delay = retryDelay * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
};

// Auth service functions
export const verifyAccessCode = async (code) => {
  return apiCall('/auth/verify', {
    method: 'POST',
    body: JSON.stringify({ code }),
    // Important: do not retry login attempts, or it will inflate the rate limiter
    maxRetries: 0
  });
};

export const checkAuthStatus = async () => {
  return apiCall('/auth/me');
};

export const logout = async () => {
  return apiCall('/auth/logout', {
    method: 'POST'
  });
};

export const extendSession = async () => {
  const token = localStorage.getItem('token');  
  if (!token) {
    throw new Error('No token available for session extension');
  }
  
  try {
    const result = await apiCall('/auth/extend-session', {
      method: 'POST'
    });
    return result;
  } catch (error) {
    console.error('extendSession API error:', error);
    throw error;
  }
};

export const checkSessionStatus = async () => {
  return apiCall('/auth/session-status');
};

export const generateAccessCode = async (userId) => {
  return apiCall('/admin/generate-code', {
    method: 'POST',
    body: JSON.stringify({ userId })
  });
};

// Admin service functions
export const getAllUsers = async () => {
  return apiCall('/admin/users');
};

export const createUser = async (userData) => {
  return apiCall('/admin/create-user', {
    method: 'POST',
    body: JSON.stringify(userData)
  });
};

export const updateUser = async (userId, userData) => {
  return apiCall(`/admin/users/${userId}`, {
    method: 'PUT',
    body: JSON.stringify(userData)
  });
};

export const deleteUser = async (userId) => {
  return apiCall(`/admin/users/${userId}`, {
    method: 'DELETE'
  });
};
