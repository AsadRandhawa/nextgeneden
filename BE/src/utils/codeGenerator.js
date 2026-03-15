const crypto = require('crypto');

const generateAccessCode = () => {
  // Generate a 6-character code in A1B2C! format
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const specialChars = '!@#$%^&*';
  
  let code = '';
  
  // Generate alternating letters and numbers (5 characters)
  for (let i = 0; i < 5; i++) {
    if (i % 2 === 0) {
      // Even positions: letters
      code += letters.charAt(Math.floor(Math.random() * letters.length));
    } else {
      // Odd positions: numbers
      code += numbers.charAt(Math.floor(Math.random() * numbers.length));
    }
  }
  
  // Add special character at the end
  code += specialChars.charAt(Math.floor(Math.random() * specialChars.length));
  
  return code;
};

module.exports = { generateAccessCode };