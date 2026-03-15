/**
 * Onboarding utilities
 * Handles checking and managing onboarding completion status
 */

import { 
  listSocialCalendarBusinesses, 
  listMarketResearchBusinesses,
  listVideoScriptProfiles,
  listProductDescriptionBusinesses,
  listRealEstateListingProfiles
} from '../api/tools';
import logger from './logger';

/**
 * Check if user has any existing profiles/data to determine if onboarding was completed
 * @returns {Promise<boolean>} - True if user has any profiles, false otherwise
 */
export const checkHasExistingData = async () => {
  try {
    // Check each premium tool for existing profiles
    const [
      socialCalendar,
      marketResearch,
      videoScript,
      productDescription,
      realEstate
    ] = await Promise.allSettled([
      listSocialCalendarBusinesses(),
      listMarketResearchBusinesses(),
      listVideoScriptProfiles(),
      listProductDescriptionBusinesses(),
      listRealEstateListingProfiles()
    ]);

    // Check if any API call succeeded and has data
    const hasData = [
      socialCalendar,
      marketResearch,
      videoScript,
      productDescription,
      realEstate
    ].some(result => {
      if (result.status === 'fulfilled' && result.value) {
        const data = result.value;
        // Handle different response formats
        if (Array.isArray(data) && data.length > 0) {
          return true;
        }
        if (data.data && Array.isArray(data.data) && data.data.length > 0) {
          return true;
        }
      }
      return false;
    });

    return hasData;
  } catch (error) {
    logger.error('Error checking existing data:', error);
    return false;
  }
};

/**
 * Get onboarding completion status
 * Checks localStorage first, then falls back to checking backend for existing data
 * @returns {Promise<boolean>} - True if onboarding is completed, false otherwise
 */
export const isOnboardingCompleted = async () => {
  // First check localStorage
  const localStorageValue = localStorage.getItem('onboardingCompleted');
  if (localStorageValue === 'true') {
    return true;
  }

  // If localStorage is cleared or not set, check if user has existing data
  const hasExistingData = await checkHasExistingData();
  
  // If user has existing data, mark onboarding as completed in localStorage
  if (hasExistingData) {
    localStorage.setItem('onboardingCompleted', 'true');
    return true;
  }

  return false;
};

/**
 * Mark onboarding as completed
 */
export const markOnboardingCompleted = () => {
  localStorage.setItem('onboardingCompleted', 'true');
};

/**
 * Reset onboarding status (for testing purposes)
 */
export const resetOnboardingStatus = () => {
  localStorage.removeItem('onboardingCompleted');
};

export default {
  checkHasExistingData,
  isOnboardingCompleted,
  markOnboardingCompleted,
  resetOnboardingStatus,
};
