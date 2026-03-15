/**
 * useToolGenerator - Shared hook for all AI tool form components
 * 
 * Eliminates duplication across CaptionGenerator, HashtagGenerator,
 * BlogTopic, ContentIdeas, EmailReply, etc.
 * 
 * Handles: loading state, error handling, credit checks, API calls,
 * credit updates, and input sanitization.
 */
import { useState, useCallback } from 'react';
import { sanitizeInput } from '../utils/sanitize';
import { cleanForJSON } from '../utils/safeJSON';
import logger from '../utils/logger';

/**
 * @param {object} options
 * @param {Function} options.apiCall - The API function to call (e.g., generateCaption)
 * @param {string} options.toolName - Tool identifier for logging
 * @param {string} options.responseKey - Key to extract from API response (e.g., 'captions', 'hashtags')
 * @param {Function} [options.onCreditsUpdate] - Callback to update credits after generation
 * @param {number|string} [options.userCredits] - Current user credits
 */
export const useToolGenerator = ({
  apiCall,
  toolName,
  responseKey,
  onCreditsUpdate,
  userCredits,
}) => {
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  /**
   * Check if user has enough credits
   */
  const hasCredits = useCallback(() => {
    if (userCredits === 'unlimited' || userCredits === '∞') return true;
    return typeof userCredits === 'number' && userCredits > 0;
  }, [userCredits]);

  /**
   * Sanitize all string values in a data object and ensure JSON-serializability
   */
  const sanitizePayload = useCallback((data) => {
    try {
      // First, clean the data to remove non-serializable values
      const cleaned = cleanForJSON(data);
      
      // Then sanitize all string values
      const sanitized = {};
      for (const [key, value] of Object.entries(cleaned)) {
        if (typeof value === 'string') {
          sanitized[key] = sanitizeInput(value);
        } else if (value === null || value === undefined) {
          sanitized[key] = value;
        } else if (typeof value === 'number' || typeof value === 'boolean') {
          sanitized[key] = value;
        } else if (Array.isArray(value)) {
          // Sanitize array elements
          sanitized[key] = value.map(item => 
            typeof item === 'string' ? sanitizeInput(item) : item
          );
        } else if (typeof value === 'object') {
          // Recursively sanitize nested objects
          sanitized[key] = sanitizePayload(value);
        } else {
          sanitized[key] = value;
        }
      }
      return sanitized;
    } catch (error) {
      logger.error('Error sanitizing payload:', error);
      // Return empty object if sanitization fails
      return {};
    }
  }, []);

  /**
   * Validate required fields and check credits before generation
   * @param {object} data - Form data object
   * @param {string[]} requiredFields - Array of required field names
   * @returns {boolean} - Whether validation passed
   */
  const validate = useCallback((data, requiredFields = []) => {
    setError('');

    for (const field of requiredFields) {
      if (!data[field] || (typeof data[field] === 'string' && !data[field].trim())) {
        setError('Please fill all required fields!');
        return false;
      }
    }

    if (!hasCredits()) {
      setError('You have no credits left! Please upgrade your plan to continue.');
      return false;
    }

    return true;
  }, [hasCredits]);

  /**
   * Execute the generation API call with full error handling
   * @param {object} payload - Data to send to the API
   * @returns {object|null} - API response or null on error
   */
  const generate = useCallback(async (payload) => {
    setError('');
    setLoading(true);
    setOutput('');

    try {
      const sanitized = sanitizePayload(payload);
      
      // Validate that sanitized payload is not empty
      if (!sanitized || Object.keys(sanitized).length === 0) {
        throw new Error('Invalid data format. Please check your input fields.');
      }
      
      const response = await apiCall(sanitized);

      // Extract output using the configured response key
      const result = response[responseKey] || response.content || '';
      setOutput(result);

      // Update credits if callback provided
      if (onCreditsUpdate && response.remaining !== undefined) {
        onCreditsUpdate(response.remaining);
      }

      return response;
    } catch (err) {
      // Handle different types of errors
      let errorMessage;
      
      if (err.statusText === 'Serialization Error') {
        errorMessage = 'Invalid data format. Please check that you have entered valid text in all fields.';
      } else if (err.message) {
        errorMessage = err.message;
      } else {
        errorMessage = `Failed to generate ${toolName}. Please try again.`;
      }
      
      setError(errorMessage);
      logger.error(`${toolName} generation error:`, err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [apiCall, responseKey, toolName, onCreditsUpdate, sanitizePayload]);

  /**
   * Clear output and error state
   */
  const reset = useCallback(() => {
    setOutput('');
    setError('');
  }, []);

  return {
    output,
    loading,
    error,
    generate,
    validate,
    reset,
    setError,
    hasCredits,
  };
};

export default useToolGenerator;
