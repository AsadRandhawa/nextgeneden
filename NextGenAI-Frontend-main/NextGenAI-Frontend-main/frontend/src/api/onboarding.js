import { get, post } from './client.js';
import logger from '../utils/logger';

/**
 * Onboarding Survey API
 * Endpoints for managing user onboarding survey data
 */

/**
 * Get User's Onboarding Survey
 * GET /onboarding-survey/
 * 
 * Fetches the current user's saved onboarding survey.
 * Use this to pre-populate the form when the user revisits their profile.
 * 
 * @returns {Promise<Object>} User's survey data
 * @throws {Error} 404 if user has not submitted a survey (not an error - just means user skipped)
 * 
 * Response (200 OK):
 * {
 *   "id": "550e8400-e29b-41d4-a716-446655440000",
 *   "user_id": "123e4567-e89b-12d3-a456-426614174000",
 *   "based_in": "New York, USA",
 *   "description": "I run a small e-commerce store",
 *   "work_type": "freelancer",
 *   "main_goal": ["increase_sales", "automate_tasks"],
 *   "ai_comfort": "intermediate",
 *   "ai_response_preference": "detailed"
 * }
 */
export const getSurvey = async () => {
  try {
    const response = await get('/onboarding-survey/');
    return response;
  } catch (error) {
    // 404 is not an error - just means user hasn't completed survey yet
    if (error.response?.status === 404) {
      logger.info('No onboarding survey found for user (expected on first visit)');
      throw error;
    }
    logger.error('Failed to fetch onboarding survey:', error.message);
    throw error;
  }
};

/**
 * Submit / Update Onboarding Survey
 * POST /onboarding-survey/
 * 
 * Creates or updates the user's onboarding survey.
 * If no survey exists yet, it creates one.
 * If one already exists, it updates it.
 * 
 * The frontend never needs to differentiate between creating and updating.
 * Always call this POST endpoint.
 * 
 * @param {Object} surveyData - Survey data to submit
 * @param {string} [surveyData.based_in] - Where user/business is located
 * @param {string} [surveyData.description] - Description of business or work
 * @param {string} [surveyData.work_type] - Type of work (freelancer, agency, etc.)
 * @param {string[]} [surveyData.main_goal] - Array of selected goals
 * @param {string} [surveyData.ai_comfort] - Comfort level with AI (beginner, intermediate, expert)
 * @param {string} [surveyData.ai_response_preference] - Preferred response style (concise, detailed)
 * 
 * @returns {Promise<Object>} Updated survey data
 * 
 * Note: All fields are optional. Send only the fields the user has filled in.
 * Fields not included in the request will be left unchanged on the server.
 * 
 * Response (200 OK):
 * Returns the full updated survey object (same structure as getSurvey)
 */
export const submitSurvey = async (surveyData) => {
  try {
    // Validate main_goal is always an array
    if (surveyData.main_goal && !Array.isArray(surveyData.main_goal)) {
      logger.warn('main_goal must be an array, converting...');
      surveyData.main_goal = [surveyData.main_goal];
    }

    const response = await post('/onboarding-survey/', surveyData);
    logger.info('Survey submitted successfully');
    return response;
  } catch (error) {
    logger.error('Failed to submit onboarding survey:', error.message);
    throw error;
  }
};

/**
 * Upsert Survey (Create or Update)
 * Alias for submitSurvey - POST /onboarding-survey/
 * 
 * @param {Object} surveyData - Survey data
 * @returns {Promise<Object>} Updated survey
 */
export const upsertSurvey = submitSurvey;

/**
 * Update Specific Survey Fields
 * POST /onboarding-survey/
 * 
 * Convenience function to update only specific fields.
 * Other fields will remain unchanged on the server.
 * 
 * @param {Object} fieldsToUpdate - Only the fields to update
 * @returns {Promise<Object>} Updated survey
 */
export const updateSurveyFields = async (fieldsToUpdate) => {
  try {
    const response = await post('/onboarding-survey/', fieldsToUpdate);
    logger.info('Survey fields updated successfully');
    return response;
  } catch (error) {
    logger.error('Failed to update survey fields:', error.message);
    throw error;
  }
};

export default {
  getSurvey,
  submitSurvey,
  upsertSurvey,
  updateSurveyFields
};
