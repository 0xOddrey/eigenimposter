#!/usr/bin/env node

/**
 * Quick test to verify the EigenAI word extraction is working
 */

const axios = require('axios');

async function testWordExtraction() {
  console.log('🎮 Testing EigenAI Word Extraction');
  console.log('===================================\n');

  try {
    // Start a game
    console.log('🎯 Starting game...');
    const gameResponse = await axios.post('http://localhost:3000/api/game/start');
    
    if (!gameResponse.data.success) {
      throw new Error('Failed to start game');
    }
    
    const gameId = gameResponse.data.game.id;
    const game = gameResponse.data.game;
    
    console.log(`✅ Game ID: ${gameId}`);
    console.log(`🎯 Secret Word: ${game.secretWord}`);
    console.log(`🕵️ Human is imposter: ${game.humanIsImposter}`);
    console.log('');

    // Submit a human word to trigger AI responses
    console.log('👤 Human submits word: "test"');
    const wordResponse = await axios.post(`http://localhost:3000/api/game/${gameId}/word`, {
      word: 'test'
    });
    
    if (!wordResponse.data.success) {
      throw new Error(`Word submission failed: ${wordResponse.data.error}`);
    }
    
    const updatedGame = wordResponse.data.game;
    
    console.log('\n🤖 AI Agent Results:');
    console.log('===================');
    
    // Check AI players and their words
    updatedGame.players.forEach((player, index) => {
      if (player.type === 'ai') {
        console.log(`\n${player.name}:`);
        console.log(`  Role: ${player.isImposter ? 'Imposter' : 'Citizen'}`);
        console.log(`  Words: [${player.words.join(', ')}]`);
        
        if (player.words.length > 0) {
          const latestWord = player.words[player.words.length - 1];
          console.log(`  Latest: "${latestWord}"`);
          
          // Assess the word quality
          const assessment = assessWord(latestWord, game.secretWord, player.isImposter);
          console.log(`  Quality: ${assessment.quality}`);
          if (assessment.issues.length > 0) {
            console.log(`  Issues: ${assessment.issues.join(', ')}`);
          }
        } else {
          console.log(`  ❌ No words generated!`);
        }
      }
    });
    
    console.log('\n✅ Test completed successfully!');
    
    // Quick summary
    const aiPlayers = updatedGame.players.filter(p => p.type === 'ai');
    const totalWords = aiPlayers.reduce((sum, p) => sum + p.words.length, 0);
    const expectedWords = aiPlayers.length; // Should be 1 word per AI player
    
    console.log(`\n📊 Summary:`);
    console.log(`  Expected AI words: ${expectedWords}`);
    console.log(`  Actual AI words: ${totalWords}`);
    console.log(`  Success rate: ${Math.round((totalWords / expectedWords) * 100)}%`);
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.response?.data) {
      console.error('Response data:', error.response.data);
    }
  }
}

function assessWord(word, secretWord, isImposter) {
  const assessment = {
    quality: 'unknown',
    issues: []
  };

  // Handle undefined/null inputs
  if (!word) {
    assessment.issues.push('No word provided');
    assessment.quality = 'poor';
    return assessment;
  }
  
  if (!secretWord) {
    assessment.issues.push('No secret word available');
    assessment.quality = 'fair'; // Can't assess relevance without secret word
  }

  // Check for meta words
  const metaWords = ['analysis', 'respond', 'word', 'single', 'need', 'output', 'error'];
  if (metaWords.includes(word.toLowerCase())) {
    assessment.issues.push('Meta word');
    assessment.quality = 'poor';
    return assessment;
  }

  // Check format
  if (!/^[a-z]+$/.test(word)) {
    assessment.issues.push('Invalid format');
  }
  
  if (word.length < 3 || word.length > 12) {
    assessment.issues.push(`Invalid length: ${word.length}`);
  }

  // Check relevance for non-imposters
  if (!isImposter && secretWord) {
    const relevantWords = {
      'Spotify': ['music', 'streaming', 'playlist', 'audio', 'songs'],
      'Netflix': ['streaming', 'movies', 'shows', 'video'],
      'Apple': ['fruit', 'tree', 'red', 'computer', 'phone'],
      'Guitar': ['strings', 'music', 'instrument', 'sound'],
      'Disney': ['mickey', 'magic', 'animation', 'castle', 'princess', 'movies'],
      'Google': ['search', 'engine', 'alphabet', 'tech', 'web', 'internet']
    };
    
    const relevant = relevantWords[secretWord] || [];
    if (relevant.includes(word.toLowerCase())) {
      assessment.quality = 'excellent';
    } else if (word.toLowerCase().includes(secretWord.toLowerCase()) || secretWord.toLowerCase().includes(word.toLowerCase())) {
      assessment.quality = 'good';
    } else {
      assessment.quality = 'fair';
      assessment.issues.push('Low relevance');
    }
  } else {
    // For imposters, check if it's a good guess based on available clues
    const imposterWords = {
      'test': ['exam', 'quiz', 'check', 'trial', 'assessment']
    };
    
    // Get the latest human word as context
    const relevantToContext = imposterWords['test'] || [];
    if (relevantToContext.includes(word.toLowerCase())) {
      assessment.quality = 'excellent';
    } else {
      assessment.quality = assessment.issues.length === 0 ? 'good' : 'fair';
    }
  }

  return assessment;
}

// Run the test
testWordExtraction().catch(console.error);