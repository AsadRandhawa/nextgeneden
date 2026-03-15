// Test script to dynamically increase prompt rankings
// Run this to add ratings to your prompts
// Mock localStorage for Node.js environment
global.localStorage = {
  getItem: () => "fake-test-token", // Pretend we have a login token
  setItem: () => {},
  removeItem: () => {},
  clear: () => {}
};

import { rateSystemPrompt } from './src/services/videoService.js';

// Function to add multiple ratings to increase ranking
async function increasePromptRanking(promptId, ratings = []) {
  
  for (const rating of ratings) {
    try {
      await rateSystemPrompt(promptId, rating.rating, rating.comment);
    } catch (error) {
      console.error(`❌ Failed to add rating:`, error.message);
    }
  }
}

// Example: Increase "Ali's latest prompt" (ID: 36) ranking
async function testRanking() {
  // Add multiple positive ratings to boost ranking
  const positiveRatings = [
    { rating: 1, comment: "Excellent prompt quality" },
    { rating: 1, comment: "Very helpful for video generation" },
    { rating: 1, comment: "Great results with this prompt" },
    { rating: 1, comment: "Highly recommended" },
    { rating: 1, comment: "Perfect for my use case" },
    { rating: 1, comment: "Outstanding performance" },
    { rating: 1, comment: "Best prompt I've used" },
    { rating: 1, comment: "Excellent clarity and results" },
    { rating: 1, comment: "Very satisfied with output" },
    { rating: 1, comment: "Top quality prompt" }
  ];
  
  // Add some neutral ratings for realism
  const neutralRatings = [
    { rating: 2, comment: "Decent prompt" },
    { rating: 2, comment: "Average results" },
    { rating: 2, comment: "Okay for basic use" }
  ];
  
  // Add a few negative ratings for realistic distribution
  const negativeRatings = [
    { rating: 3, comment: "Could be better" },
    { rating: 3, comment: "Not quite what I expected" }
  ];
  
  // Combine all ratings
  const allRatings = [...positiveRatings, ...neutralRatings, ...negativeRatings];
  
  // Apply to "Ali's latest prompt" (ID: 36)
  await increasePromptRanking(36, allRatings);
  
}

// Run the test
testRanking().catch(console.error);
