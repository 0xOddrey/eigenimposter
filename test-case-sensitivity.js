#!/usr/bin/env node

/**
 * Test case sensitivity in secret word blocking
 */

// Simulate the blocking logic
function isSecretWordMatch(word, secretWord) {
  if (!secretWord || !word) {
    return false;
  }
  
  // Check exact match (case-insensitive)
  if (word.toLowerCase() === secretWord.toLowerCase()) {
    console.log(`🚫 Word "${word}" matches secret word "${secretWord}" - BLOCKED`);
    return true;
  }
  
  return false;
}

console.log('🔍 Testing Case Sensitivity Issues');
console.log('=================================\n');

// Test the specific case that failed
console.log('Testing "football" vs "Football":');
console.log('Result:', isSecretWordMatch('football', 'Football'));

console.log('\nTesting "boat" vs "Boat":');
console.log('Result:', isSecretWordMatch('boat', 'Boat'));

console.log('\nTesting "camera" vs "Camera":');
console.log('Result:', isSecretWordMatch('camera', 'Camera'));

console.log('\nExpected: All should return true and show BLOCKED message');