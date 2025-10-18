#!/usr/bin/env node

/**
 * EigenImposter End-to-End Test Suite
 * Comprehensive test for game functionality, AI quality, and error handling
 */

const axios = require('axios');

class EigenImposterTest {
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

    async runFullTest() {
        console.log('🎮 EigenImposter End-to-End Test Suite');
        console.log('======================================\n');

        try {
            // Test 1: Health check
            await this.testHealthEndpoint();
            
            // Test 2: Start game and validate setup
            await this.startGameTest();
            
            // Test 3: Play all rounds with quality assessment
            await this.playAllRoundsTest();
            
            // Test 4: Finish game with voting
            await this.finishGameTest();
            
            // Test 5: Error handling
            await this.errorHandlingTest();
            
            // Final assessment
            this.assessOverallQuality();
            this.printFinalReport();
            
        } catch (error) {
            console.error('❌ Test suite failed:', error.message);
            this.results.issues.push(`Test failure: ${error.message}`);
            this.printFinalReport();
        }
    }

    async testHealthEndpoint() {
        console.log('🏥 Testing health endpoint...');
        try {
            const response = await axios.get(`${this.baseUrl}/health`);
            if (response.status === 200) {
                console.log('✅ Health check passed\n');
            } else {
                throw new Error(`Health check failed with status ${response.status}`);
            }
        } catch (error) {
            console.log('❌ Health check failed:', error.message);
            this.results.issues.push('Health endpoint not responding');
        }
    }

    async startGameTest() {
        console.log('🎯 Testing game creation...');
        
        const response = await axios.post(`${this.baseUrl}/api/game/start`);
        
        if (!response.data.success) {
            throw new Error('Failed to start game');
        }
        
        this.gameId = response.data.game.id;
        const game = response.data.game;
        
        // Validate game structure
        this.validateGameStructure(game);
        
        console.log(`✅ Game created successfully!`);
        console.log(`   Game ID: ${this.gameId}`);
        console.log(`   Secret Word: ${game.secretWord}`);
        console.log(`   Human Role: ${game.humanIsImposter ? 'Imposter' : 'Citizen'}`);
        console.log(`   AI Agents: ${game.players.filter(p => p.type === 'ai').length}`);
        console.log('');
        
        this.results.gameStarted = true;
        this.results.secretWord = game.secretWord;
        this.results.humanIsImposter = game.humanIsImposter;
        this.results.maxRounds = game.maxRounds;
    }

    validateGameStructure(game) {
        const requiredFields = ['id', 'secretWord', 'humanIsImposter', 'currentRound', 'maxRounds', 'players'];
        for (const field of requiredFields) {
            if (!(field in game)) {
                throw new Error(`Game missing required field: ${field}`);
            }
        }
        
        if (game.players.length !== 4) {
            throw new Error(`Expected 4 players, got ${game.players.length}`);
        }
        
        const humanPlayers = game.players.filter(p => p.type === 'human');
        const aiPlayers = game.players.filter(p => p.type === 'ai');
        
        if (humanPlayers.length !== 1 || aiPlayers.length !== 3) {
            throw new Error(`Invalid player distribution: ${humanPlayers.length} human, ${aiPlayers.length} AI`);
        }
    }

    async playAllRoundsTest() {
        console.log('🎮 Testing gameplay rounds...\n');
        
        for (let round = 1; round <= this.results.maxRounds; round++) {
            console.log(`--- Round ${round} ---`);
            await this.playRoundTest(round);
            console.log('');
        }
    }

    async playRoundTest(roundNumber) {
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
                this.results.rounds.push(roundData);
                return;
            }
            
            roundData.humanWord = humanWord;
            const game = response.data.game;
            
            // Analyze AI responses
            game.players.forEach((player) => {
                if (player.type === 'ai') {
                    const aiWord = player.words[roundNumber - 1];
                    const roleIcon = player.isImposter ? '🕵️ [IMPOSTER]' : '🤖';
                    console.log(`${roleIcon} ${player.name}: "${aiWord}"`);
                    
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
            'need', 'must', 'should', 'error', 'unknown', 'yourword', 'example'
        ];
        
        if (metaWords.includes(word.toLowerCase())) {
            assessment.issues.push(`Meta/instruction word: "${word}"`);
            assessment.quality = 'poor';
            return assessment;
        }

        // Check word format
        if (word.length < 2 || word.length > 15) {
            assessment.issues.push(`Invalid length: ${word.length} chars`);
        }
        
        if (!/^[a-zA-Z]+$/.test(word)) {
            assessment.issues.push(`Invalid format: "${word}"`);
        }

        // Check if word is the secret word itself
        if (word.toLowerCase() === secretWord.toLowerCase()) {
            assessment.issues.push(`Used secret word: "${word}"`);
        }

        // Assess relevance based on role
        if (!isImposter) {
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
            // For imposters - should be plausible but not too revealing
            if (this.isGenericWord(word)) {
                assessment.issues.push(`Too generic for imposter: "${word}"`);
            } else {
                assessment.score += 2;
            }
        }

        // Determine overall quality
        if (assessment.issues.length === 0) {
            assessment.quality = assessment.score >= 3 ? 'excellent' : 'good';
        } else if (assessment.issues.length === 1 && !assessment.issues[0].includes('Meta/instruction')) {
            assessment.quality = 'fair';
        } else {
            assessment.quality = 'poor';
        }

        return assessment;
    }

    checkWordRelevance(word, secretWord) {
        // Word associations for testing
        const associations = {
            'Guitar': ['strings', 'music', 'sound', 'acoustic', 'electric', 'chords', 'play', 'instrument', 'band', 'rock', 'melody'],
            'Paris': ['france', 'eiffel', 'tower', 'city', 'europe', 'romance', 'metro', 'louvre', 'bread', 'fashion', 'wine'],
            'Disney': ['magic', 'mickey', 'princess', 'castle', 'animation', 'movies', 'park', 'fantasy', 'family', 'cartoon'],
            'Twitter': ['tweets', 'social', 'bird', 'timeline', 'hashtag', 'followers', 'posts', 'platform', 'blue'],
            'Starbucks': ['coffee', 'latte', 'green', 'barista', 'caffeine', 'beans', 'mermaid', 'frappuccino', 'cafe']
        };

        const secretAssociations = associations[secretWord] || [];
        const wordLower = word.toLowerCase();
        
        if (secretAssociations.includes(wordLower)) {
            return 'high';
        }
        
        // Check for partial matches
        if (secretWord.toLowerCase().includes(wordLower) || wordLower.includes(secretWord.toLowerCase())) {
            return 'medium';
        }
        
        // Check thematic relevance
        const themes = {
            'Guitar': ['music', 'sound', 'instrument', 'audio'],
            'Paris': ['city', 'france', 'europe', 'travel'],
            'Disney': ['entertainment', 'family', 'movies', 'animation'],
            'Twitter': ['social', 'media', 'internet', 'communication'],
            'Starbucks': ['drink', 'beverage', 'cafe', 'business']
        };
        
        const secretThemes = themes[secretWord] || [];
        if (secretThemes.some(theme => wordLower.includes(theme) || theme.includes(wordLower))) {
            return 'low';
        }
        
        return 'none';
    }

    isGenericWord(word) {
        const genericWords = [
            'thing', 'item', 'object', 'stuff', 'something', 'anything',
            'special', 'interesting', 'common', 'normal', 'regular', 'basic',
            'good', 'nice', 'cool', 'great', 'awesome', 'amazing', 'test'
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
        return testWords[secretWord] || ['related', 'word', 'choice'];
    }

    async finishGameTest() {
        console.log('🗳️ Testing game completion...');
        
        try {
            // Submit vote/guess
            const votePayload = this.results.humanIsImposter 
                ? { guessedWord: this.results.secretWord.toLowerCase() }
                : { suspectedImposterIndex: 1 };
            
            const response = await axios.post(`${this.baseUrl}/api/game/${this.gameId}/vote`, votePayload);
            
            if (response.data.success) {
                this.results.finalResult = response.data.result;
                console.log(`✅ Game completed! Winner: ${response.data.result.winner}`);
                console.log(`   Imposter was: ${response.data.result.imposterRevealed}`);
            } else {
                this.results.issues.push(`Vote failed: ${response.data.error}`);
            }
        } catch (error) {
            this.results.issues.push(`Vote error: ${error.message}`);
        }
    }

    async errorHandlingTest() {
        console.log('🔧 Testing error handling...');
        
        try {
            // Test invalid game ID
            const invalidResponse = await axios.post(`${this.baseUrl}/api/game/invalid-id/word`, {
                word: 'test'
            }).catch(err => err.response);
            
            if (invalidResponse && invalidResponse.status >= 400) {
                console.log('✅ Invalid game ID properly rejected');
            } else {
                this.results.issues.push('Invalid game ID not properly handled');
            }
            
            // Test invalid word submission
            const badWordResponse = await axios.post(`${this.baseUrl}/api/game/${this.gameId}/word`, {
                word: '123invalid!'
            }).catch(err => err.response);
            
            if (badWordResponse && !badWordResponse.data.success) {
                console.log('✅ Invalid word format properly rejected');
            } else {
                this.results.issues.push('Invalid word format not properly handled');
            }
            
        } catch (error) {
            console.log('⚠️ Error handling test had issues:', error.message);
        }
    }

    assessOverallQuality() {
        let totalWords = 0;
        let metaWords = 0;
        let relevantWords = 0;
        let excellentWords = 0;
        let qualityScores = { excellent: 0, good: 0, fair: 0, poor: 0 };
        
        this.results.rounds.forEach(round => {
            round.aiWords.forEach(aiData => {
                totalWords++;
                
                if (aiData.assessment.quality) {
                    qualityScores[aiData.assessment.quality]++;
                }
                
                if (aiData.assessment.quality === 'excellent') {
                    excellentWords++;
                }
                
                if (aiData.assessment.issues.some(issue => issue.includes('Meta/instruction'))) {
                    metaWords++;
                }
                
                if (['high', 'medium'].includes(aiData.assessment.relevance)) {
                    relevantWords++;
                }
            });
        });
        
        this.results.assessment = {
            totalWords,
            metaWords,
            relevantWords,
            excellentWords,
            qualityDistribution: qualityScores,
            metaWordPercentage: Math.round((metaWords / totalWords) * 100),
            relevancePercentage: Math.round((relevantWords / totalWords) * 100),
            excellencePercentage: Math.round((excellentWords / totalWords) * 100),
            overallQuality: this.calculateOverallQuality(qualityScores, totalWords)
        };
    }

    calculateOverallQuality(scores, total) {
        if (total === 0) return 'Unknown';
        
        const weightedScore = (scores.excellent * 4 + scores.good * 3 + scores.fair * 2 + scores.poor * 1) / total;
        
        if (weightedScore >= 3.5) return 'Excellent';
        if (weightedScore >= 2.5) return 'Good';
        if (weightedScore >= 1.5) return 'Fair';
        return 'Poor';
    }

    printFinalReport() {
        console.log('\n' + '='.repeat(60));
        console.log('📋 EIGENIMPOSTER END-TO-END TEST REPORT');
        console.log('='.repeat(60));
        
        console.log(`\n🎯 Game Summary:`);
        console.log(`   Secret Word: ${this.results.secretWord || 'N/A'}`);
        console.log(`   Human Role: ${this.results.humanIsImposter ? 'Imposter' : 'Citizen'}`);
        console.log(`   Rounds Completed: ${this.results.rounds.length}/${this.results.maxRounds || 'N/A'}`);
        console.log(`   Game Winner: ${this.results.finalResult?.winner || 'N/A'}`);
        
        if (this.results.assessment.totalWords > 0) {
            console.log(`\n🤖 AI Performance Metrics:`);
            console.log(`   Total AI Responses: ${this.results.assessment.totalWords}`);
            console.log(`   Quality Distribution:`);
            Object.entries(this.results.assessment.qualityDistribution).forEach(([quality, count]) => {
                console.log(`     ${quality}: ${count} words (${Math.round(count/this.results.assessment.totalWords*100)}%)`);
            });
            console.log(`   Meta/Instruction Words: ${this.results.assessment.metaWords} (${this.results.assessment.metaWordPercentage}%)`);
            console.log(`   Relevant Words: ${this.results.assessment.relevantWords} (${this.results.assessment.relevancePercentage}%)`);
            console.log(`   Overall Quality Rating: ${this.results.assessment.overallQuality}`);
        }
        
        if (this.results.rounds.length > 0) {
            console.log(`\n📝 Round-by-Round Analysis:`);
            this.results.rounds.forEach((round, index) => {
                console.log(`\n   Round ${index + 1}:`);
                console.log(`     Human: "${round.humanWord}"`);
                round.aiWords.forEach(ai => {
                    const issueStr = ai.assessment.issues.length > 0 ? ` ⚠️` : ' ✅';
                    console.log(`     ${ai.agentName}: "${ai.word}" [${ai.assessment.quality}]${issueStr}`);
                });
            });
        }
        
        console.log(`\n${this.results.issues.length > 0 ? '⚠️' : '✅'} Issues Found: ${this.results.issues.length}`);
        if (this.results.issues.length > 0) {
            this.results.issues.forEach(issue => {
                console.log(`   - ${issue}`);
            });
        }
        
        // Overall test result
        const testPassed = this.results.gameStarted && 
                           this.results.rounds.length === this.results.maxRounds &&
                           this.results.assessment.metaWordPercentage < 30 &&
                           this.results.issues.length < 3;
        
        console.log(`\n🎯 Test Result: ${testPassed ? '✅ PASSED' : '❌ FAILED'}`);
        console.log(`   Game completed successfully: ${this.results.gameStarted ? '✅' : '❌'}`);
        console.log(`   All rounds played: ${this.results.rounds.length === this.results.maxRounds ? '✅' : '❌'}`);
        console.log(`   AI quality acceptable: ${this.results.assessment.metaWordPercentage < 30 ? '✅' : '❌'}`);
        console.log(`   Minimal issues: ${this.results.issues.length < 3 ? '✅' : '❌'}`);
        
        console.log('\n' + '='.repeat(60));
        console.log(`🏁 Test completed. Status: ${testPassed ? 'SUCCESS' : 'NEEDS_ATTENTION'}`);
        console.log('='.repeat(60));
    }
}

// Run the comprehensive test
const tester = new EigenImposterTest();
tester.runFullTest().catch(console.error);