#!/usr/bin/env node

/**
 * Full Game Test Script for EigenImposter
 * Tests AI responses quality and game mechanics
 */

const axios = require('axios');

class GameTester {
  constructor() {
    this.baseUrl = 'http://localhost:3000';
    this.gameId = null;
    this.results = {
      gameStarted: false,
      rounds: [],
      finalResult: null,
      issues: [],
      assessment: {}
    };
  }

  async runFullGameTest() {
    console.log('🎮 Starting EigenImposter Full Game Test');
    console.log('=====================================\n');

    try {
      // Start a new game
      await this.startGame();
      
      // Play all rounds
      await this.playAllRounds();
      
      // Vote and finish
      await this.finishGame();
      
      // Assess results
      this.assessGameQuality();
      
      // Print final report
      this.printReport();
      
    } catch (error) {
      console.error('❌ Test failed:', error.message);
      this.results.issues.push(`Test failure: ${error.message}`);
    }
  }

  async startGame() {
    console.log('🎯 Starting new game...');
    
    const response = await axios.post(`${this.baseUrl}/api/game/start`);
    
    if (!response.data.success) {
      throw new Error('Failed to start game');
    }
    
    this.gameId = response.data.game.id;
    const game = response.data.game;
    
    console.log(`✅ Game started! ID: ${this.gameId}`);
    console.log(`🎯 Secret Word: ${game.secretWord}`);
    console.log(`🕵️ Human is imposter: ${game.humanIsImposter}`);
    console.log(`📊 Max rounds: ${game.maxRounds}\n`);
    
    this.results.gameStarted = true;
    this.results.secretWord = game.secretWord;
    this.results.humanIsImposter = game.humanIsImposter;
    this.results.maxRounds = game.maxRounds;
  }

  async playAllRounds() {
    console.log('🎮 Playing all rounds...\n');
    
    for (let round = 1; round <= this.results.maxRounds; round++) {
      console.log(`--- Round ${round} ---`);
      await this.playRound(round);
      console.log('');
    }
  }

  async playRound(roundNumber) {
    const roundData = {
      round: roundNumber,
      humanWord: null,
      aiWords: [],
      issues: []
    };

    // Submit human player word
    const humanWords = this.getTestWordsForSecret(this.results.secretWord);
    const humanWord = humanWords[roundNumber - 1] || 'test';
    
    console.log(`👤 Human plays: "${humanWord}"`);
    
    try {
      const response = await axios.post(`${this.baseUrl}/api/game/${this.gameId}/word`, {
        word: humanWord
      });
      
      if (!response.data.success) {
        roundData.issues.push(`Human word submission failed: ${response.data.error}`);
        return;
      }
      
      roundData.humanWord = humanWord;
      const game = response.data.game;
      
      // Check AI responses
      game.players.forEach((player, index) => {
        if (player.type === 'ai') {
          const aiWord = player.words[roundNumber - 1];
          console.log(`🤖 ${player.name}: "${aiWord}"`);
          
          const aiData = {
            agentName: player.name,
            word: aiWord,
            isImposter: player.isImposter,
            assessment: this.assessAIWord(aiWord, this.results.secretWord, player.isImposter)
          };
          
          roundData.aiWords.push(aiData);
          
          if (aiData.assessment.issues.length > 0) {
            roundData.issues.push(...aiData.assessment.issues.map(issue => 
              `${player.name}: ${issue}`
            ));
          }
        }
      });
      
    } catch (error) {
      roundData.issues.push(`Round ${roundNumber} error: ${error.message}`);
    }
    
    this.results.rounds.push(roundData);
  }

  assessAIWord(word, secretWord, isImposter) {
    const assessment = {
      quality: 'unknown',
      relevance: 'unknown',
      issues: [],
      score: 0
    };

    // Check for meta/instruction words
    const metaWords = [
      'analysis', 'respond', 'word', 'single', 'lowercase', 'clues', 'secret',
      'association', 'related', 'theme', 'avoid', 'repeat', 'instruction',
      'need', 'must', 'should', 'error', 'unknown', 'yourword'
    ];
    
    if (metaWords.includes(word.toLowerCase())) {
      assessment.issues.push(`Meta/instruction word: "${word}"`);
      assessment.quality = 'poor';
      return assessment;
    }

    // Check word length and format
    if (word.length < 3 || word.length > 12) {
      assessment.issues.push(`Invalid length: ${word.length} chars`);
    }
    
    if (!/^[a-z]+$/.test(word)) {
      assessment.issues.push(`Invalid format: "${word}"`);
    }

    // Check relevance
    if (!isImposter) {
      // For non-imposters, word should relate to secret word
      const relevance = this.checkWordRelevance(word, secretWord);
      assessment.relevance = relevance;
      
      if (relevance === 'high') {
        assessment.score += 3;
      } else if (relevance === 'medium') {
        assessment.score += 2;
      } else if (relevance === 'low') {
        assessment.score += 1;
      } else {
        assessment.issues.push(`No relevance to "${secretWord}"`);
      }
    } else {
      // For imposters, word should be thematic but not give away they don't know
      if (this.isGenericWord(word)) {
        assessment.issues.push(`Too generic for imposter: "${word}"`);
      } else {
        assessment.score += 2;
      }
    }

    // Determine overall quality
    if (assessment.issues.length === 0) {
      assessment.quality = assessment.score >= 3 ? 'excellent' : 'good';
    } else if (assessment.issues.length === 1) {
      assessment.quality = 'fair';
    } else {
      assessment.quality = 'poor';
    }

    return assessment;
  }

  checkWordRelevance(word, secretWord) {
    const associations = {
      'Guitar': ['strings', 'music', 'sound', 'acoustic', 'electric', 'chords', 'play', 'instrument', 'band', 'rock'],
      'Paris': ['france', 'eiffel', 'tower', 'city', 'europe', 'romance', 'metro', 'louvre', 'bread', 'fashion'],
      'Disney': ['magic', 'mickey', 'princess', 'castle', 'animation', 'movies', 'park', 'fantasy', 'family'],
      'Twitter': ['tweets', 'social', 'bird', 'timeline', 'hashtag', 'followers', 'posts', 'platform'],
      'Starbucks': ['coffee', 'latte', 'green', 'barista', 'caffeine', 'beans', 'mermaid', 'frappuccino']
    };

    const secretAssociations = associations[secretWord] || [];
    const wordLower = word.toLowerCase();
    
    if (secretAssociations.includes(wordLower)) {
      return 'high';
    }
    
    // Check for partial matches or related concepts
    if (secretWord.toLowerCase().includes(wordLower) || wordLower.includes(secretWord.toLowerCase())) {
      return 'medium';
    }
    
    // Check for thematic relevance
    const themeMap = {
      'Guitar': ['music', 'sound', 'instrument'],
      'Paris': ['city', 'france', 'europe'],
      'Disney': ['entertainment', 'family', 'movies'],
      'Twitter': ['social', 'media', 'internet'],
      'Starbucks': ['drink', 'beverage', 'cafe']
    };
    
    const themes = themeMap[secretWord] || [];
    if (themes.some(theme => wordLower.includes(theme) || theme.includes(wordLower))) {
      return 'low';
    }
    
    return 'none';
  }

  isGenericWord(word) {
    const genericWords = [
      'thing', 'item', 'object', 'stuff', 'something', 'anything',
      'special', 'interesting', 'common', 'normal', 'regular', 'basic',
      'good', 'nice', 'cool', 'great', 'awesome', 'amazing'
    ];
    return genericWords.includes(word.toLowerCase());
  }

  getTestWordsForSecret(secretWord) {
    const testWords = {
      'Guitar': ['strings', 'music', 'sound'],
      'Paris': ['tower', 'france', 'city'],
      'Disney': ['magic', 'castle', 'movies'],
      'Twitter': ['bird', 'social', 'posts'],
      'Starbucks': ['coffee', 'green', 'beans']
    };
    return testWords[secretWord] || ['test', 'word', 'example'];
  }

  async finishGame() {
    console.log('🗳️ Finishing game with vote...');
    
    try {
      // Vote for Agent 1 as imposter (or guess if human is imposter)
      const votePayload = this.results.humanIsImposter 
        ? { guessedWord: this.results.secretWord.toLowerCase() }
        : { suspectedImposterIndex: 1 };
      
      const response = await axios.post(`${this.baseUrl}/api/game/${this.gameId}/vote`, votePayload);
      
      if (response.data.success) {
        this.results.finalResult = response.data.result;
        console.log(`✅ Game finished! Winner: ${response.data.result.winner}`);
      } else {
        this.results.issues.push(`Vote failed: ${response.data.error}`);
      }
    } catch (error) {
      this.results.issues.push(`Vote error: ${error.message}`);
    }
  }

  assessGameQuality() {
    console.log('\n📊 Assessing Game Quality...\n');
    
    let totalWords = 0;
    let metaWords = 0;
    let relevantWords = 0;
    let duplicateWords = 0;
    let qualityScores = { excellent: 0, good: 0, fair: 0, poor: 0 };
    
    const allWords = [];
    
    this.results.rounds.forEach(round => {
      round.aiWords.forEach(aiData => {
        totalWords++;
        allWords.push(aiData.word.toLowerCase());
        
        if (aiData.assessment.quality) {
          qualityScores[aiData.assessment.quality]++;
        }
        
        if (aiData.assessment.issues.some(issue => issue.includes('Meta/instruction'))) {
          metaWords++;
        }
        
        if (aiData.assessment.relevance === 'high' || aiData.assessment.relevance === 'medium') {
          relevantWords++;
        }
      });
    });
    
    // Check for duplicates
    const wordCounts = {};
    allWords.forEach(word => {
      wordCounts[word] = (wordCounts[word] || 0) + 1;
      if (wordCounts[word] > 1) {
        duplicateWords++;
      }
    });
    
    this.results.assessment = {
      totalWords,
      metaWords,
      relevantWords,
      duplicateWords,
      qualityDistribution: qualityScores,
      metaWordPercentage: Math.round((metaWords / totalWords) * 100),
      relevancePercentage: Math.round((relevantWords / totalWords) * 100),
      duplicatePercentage: Math.round((duplicateWords / totalWords) * 100),
      overallQuality: this.calculateOverallQuality(qualityScores, totalWords)
    };
  }

  calculateOverallQuality(scores, total) {
    const weightedScore = (scores.excellent * 4 + scores.good * 3 + scores.fair * 2 + scores.poor * 1) / total;
    
    if (weightedScore >= 3.5) return 'Excellent';
    if (weightedScore >= 2.5) return 'Good';
    if (weightedScore >= 1.5) return 'Fair';
    return 'Poor';
  }

  printReport() {
    console.log('\n' + '='.repeat(50));
    console.log('📋 EIGENIMPOSTER GAME TEST REPORT');
    console.log('='.repeat(50));
    
    console.log(`\n🎯 Game Details:`);
    console.log(`   Secret Word: ${this.results.secretWord}`);
    console.log(`   Human Role: ${this.results.humanIsImposter ? 'Imposter' : 'Citizen'}`);
    console.log(`   Rounds Played: ${this.results.rounds.length}`);
    
    if (this.results.finalResult) {
      console.log(`   Winner: ${this.results.finalResult.winner}`);
    }
    
    console.log(`\n📊 AI Response Quality:`);
    console.log(`   Total AI Words: ${this.results.assessment.totalWords}`);
    console.log(`   Meta/Instruction Words: ${this.results.assessment.metaWords} (${this.results.assessment.metaWordPercentage}%)`);
    console.log(`   Relevant Words: ${this.results.assessment.relevantWords} (${this.results.assessment.relevancePercentage}%)`);
    console.log(`   Duplicate Words: ${this.results.assessment.duplicateWords} (${this.results.assessment.duplicatePercentage}%)`);
    console.log(`   Overall Quality: ${this.results.assessment.overallQuality}`);
    
    console.log(`\n📈 Quality Breakdown:`);
    Object.entries(this.results.assessment.qualityDistribution).forEach(([quality, count]) => {
      console.log(`   ${quality}: ${count} words`);
    });
    
    console.log(`\n🔍 Detailed Round Analysis:`);
    this.results.rounds.forEach((round, index) => {
      console.log(`\n   Round ${index + 1}:`);
      console.log(`     Human: "${round.humanWord}"`);
      round.aiWords.forEach(ai => {
        const issues = ai.assessment.issues.length > 0 ? ` (${ai.assessment.issues.join(', ')})` : '';
        console.log(`     ${ai.agentName}: "${ai.word}" [${ai.assessment.quality}]${issues}`);
      });
    });
    
    if (this.results.issues.length > 0) {
      console.log(`\n⚠️ Issues Found:`);
      this.results.issues.forEach(issue => {
        console.log(`   - ${issue}`);
      });
    }
    
    console.log(`\n💡 Recommendations:`);
    if (this.results.assessment.metaWordPercentage > 20) {
      console.log(`   - HIGH PRIORITY: Fix meta/instruction word extraction (${this.results.assessment.metaWordPercentage}%)`);
    }
    if (this.results.assessment.duplicatePercentage > 10) {
      console.log(`   - Fix word repetition prevention (${this.results.assessment.duplicatePercentage}%)`);
    }
    if (this.results.assessment.relevancePercentage < 60) {
      console.log(`   - Improve word relevance for non-imposters (${this.results.assessment.relevancePercentage}%)`);
    }
    if (this.results.assessment.overallQuality === 'Poor' || this.results.assessment.overallQuality === 'Fair') {
      console.log(`   - Overall quality needs improvement (${this.results.assessment.overallQuality})`);
    }
    
    console.log('\n' + '='.repeat(50));
    console.log(`Test completed. Overall Assessment: ${this.results.assessment.overallQuality}`);
    console.log('='.repeat(50));
  }
}

// Run the test
const tester = new GameTester();
tester.runFullGameTest().catch(console.error);