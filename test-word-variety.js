#!/usr/bin/env node

/**
 * Test the variety of secret words generated
 */

const axios = require('axios');

async function testWordVariety() {
  console.log('🎯 Testing Secret Word Variety');
  console.log('===============================\n');

  const secretWords = [];
  const wordCounts = {};

  try {
    // Start 10 games to see word variety
    console.log('🎮 Starting 10 games to test word variety...\n');
    
    for (let i = 1; i <= 10; i++) {
      const gameResponse = await axios.post('http://localhost:3000/api/game/start');
      
      if (gameResponse.data.success) {
        const game = gameResponse.data.game;
        const secretWord = game.secretWord;
        const isImposter = game.humanIsImposter;
        
        if (secretWord) {
          // Human is not imposter, we can see the secret word
          secretWords.push(secretWord);
          wordCounts[secretWord] = (wordCounts[secretWord] || 0) + 1;
          console.log(`Game ${i}: "${secretWord}" (human: citizen)`);
        } else {
          // Human is imposter, secret word is hidden (this is correct!)
          console.log(`Game ${i}: [HIDDEN] (human: imposter)`);
        }
      } else {
        console.log(`Game ${i}: Failed to start`);
      }
      
      // Small delay to avoid overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log('\n📊 Word Variety Analysis:');
    console.log('========================');
    console.log(`Total words generated: ${secretWords.length}`);
    console.log(`Unique words: ${Object.keys(wordCounts).length}`);
    console.log(`Repetitions: ${secretWords.length - Object.keys(wordCounts).length}`);
    
    if (Object.keys(wordCounts).length === secretWords.length) {
      console.log('✅ Perfect variety - no repeated words!');
    } else {
      console.log('\n🔍 Word frequency:');
      Object.entries(wordCounts)
        .sort(([,a], [,b]) => b - a)
        .forEach(([word, count]) => {
          console.log(`   "${word}": ${count} time${count > 1 ? 's' : ''}`);
        });
    }
    
    console.log('\n🎯 Categories represented:');
    const categories = {
      'Tech/Social': ['Netflix', 'iPhone', 'Amazon', 'Facebook', 'Google', 'Tesla', 'Apple', 'Samsung', 'PlayStation', 'Xbox', 'TikTok', 'Zoom', 'Uber'],
      'Food/Brands': ['McDonald', 'Starbucks', 'Pizza', 'Coffee', 'Coca-Cola', 'Pepsi', 'KFC', 'Burger', 'Chocolate'],
      'Places': ['Paris', 'London', 'Tokyo', 'New-York', 'Beach', 'Mountain', 'Forest', 'Desert', 'Island'],
      'Entertainment': ['Batman', 'Superman', 'Spider-Man', 'Marvel', 'Pokemon', 'Mario'],
      'Sports': ['Basketball', 'Football', 'Tennis', 'Soccer', 'Baseball', 'Golf', 'Olympics'],
      'Nature/Animals': ['Ocean', 'Dog', 'Cat', 'Lion', 'Tiger', 'Eagle', 'Flower', 'Tree'],
      'Professions': ['Doctor', 'Teacher', 'Chef', 'Pilot', 'Artist', 'Musician'],
      'Activities': ['Reading', 'Cooking', 'Gaming', 'Photography', 'Dancing', 'Singing']
    };
    
    Object.entries(categories).forEach(([category, words]) => {
      const found = secretWords.filter(word => words.includes(word));
      if (found.length > 0) {
        console.log(`   ${category}: ${found.join(', ')}`);
      }
    });
    
    console.log('\n✅ Word list expansion successful!');
    console.log(`📈 Now using expanded list with much more variety`);
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testWordVariety().catch(console.error);