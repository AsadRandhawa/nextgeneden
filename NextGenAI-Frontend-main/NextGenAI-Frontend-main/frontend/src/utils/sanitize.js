/**
 * Input sanitization and validation utilities
 * Prevents XSS and ensures clean data before sending to API
 */

/**
 * Sanitize a string by escaping HTML entities
 * Use this for any user input that will be displayed in the UI
 * @param {string} input - Raw user input
 * @returns {string} Sanitized string
 */
export const sanitizeHTML = (input) => {
    if (typeof input !== 'string') return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#x27;',
        '/': '&#x2F;',
    };
    return input.replace(/[&<>"'/]/g, (char) => map[char]);
};

/**
 * Strip all HTML tags from a string
 * @param {string} input - String that may contain HTML tags
 * @returns {string} Plain text without tags
 */
export const stripHTML = (input) => {
    if (typeof input !== 'string') return '';
    return input.replace(/<[^>]*>/g, '');
};

/**
 * Sanitize user input for API payloads
 * Trims whitespace and strips HTML tags
 * @param {string} input - Raw user input
 * @returns {string} Clean string safe for API
 */
export const sanitizeInput = (input) => {
    if (typeof input !== 'string') return '';
    return stripHTML(input).trim();
};

/**
 * Validate email format
 * @param {string} email
 * @returns {boolean}
 */
export const isValidEmail = (email) => {
    if (typeof email !== 'string') return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
};

/**
 * Validate that a string is non-empty after trimming
 * @param {string} value
 * @returns {boolean}
 */
export const isNotEmpty = (value) => {
    return typeof value === 'string' && value.trim().length > 0;
};

/**
 * Validate string length within bounds
 * @param {string} value
 * @param {number} min
 * @param {number} max
 * @returns {boolean}
 */
export const isValidLength = (value, min = 1, max = 10000) => {
    if (typeof value !== 'string') return false;
    const len = value.trim().length;
    return len >= min && len <= max;
};
