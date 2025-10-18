class EigenImposterGame {
    constructor() {
        this.gameId = null;
        this.gameState = null;
        this.pollInterval = null;
        this.isShowingError = false;
        
        this.initializeEventListeners();
    }

    initializeEventListeners() {
        // Start game button
        document.getElementById('start-game-btn').addEventListener('click', () => {
            this.startNewGame();
        });

        // Word submission
        document.getElementById('submit-word-btn').addEventListener('click', () => {
            this.submitWord();
        });

        document.getElementById('word-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.submitWord();
            }
        });

        // Voting
        document.querySelectorAll('.vote-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.submitVote(parseInt(e.target.dataset.agent));
            });
        });

        document.getElementById('submit-guess-btn').addEventListener('click', () => {
            this.submitGuess();
        });

        document.getElementById('guess-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.submitGuess();
            }
        });

        // Play again
        document.getElementById('play-again-btn').addEventListener('click', () => {
            this.resetGame();
        });

        // Retry AI turn
        document.getElementById('retry-btn').addEventListener('click', () => {
            this.retryAITurn();
        });

        // Skip agent
        document.getElementById('skip-agent-btn').addEventListener('click', () => {
            this.skipAgent();
        });
    }

    async startNewGame() {
        try {
            this.showLoading(true);
            
            const response = await fetch('/api/game/start', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const data = await response.json();
            
            if (!data.success) {
                throw new Error(data.error || 'Failed to start game');
            }

            this.gameId = data.game.id;
            this.gameState = data.game;
            
            this.showScreen('game-screen');
            this.updateGameDisplay();
            this.startPolling();
            
        } catch (error) {
            console.error('Error starting game:', error);
            alert('Failed to start game: ' + error.message);
        } finally {
            this.showLoading(false);
        }
    }

    async submitWord() {
        const wordInput = document.getElementById('word-input');
        const word = wordInput.value.trim();

        if (!word) {
            alert('Please enter a word');
            return;
        }

        if (!/^[a-zA-Z]+$/.test(word)) {
            alert('Please enter a valid word (letters only)');
            return;
        }

        try {
            document.getElementById('submit-word-btn').disabled = true;
            
            const response = await fetch(`/api/game/${this.gameId}/word`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ word })
            });

            const data = await response.json();
            
            if (!data.success) {
                const errorMessage = data.error || 'Failed to submit word';
                
                // Check if it's an AI agent error that we can retry
                if (errorMessage.includes('AI Agent') && errorMessage.includes('failed')) {
                    this.showAIError(errorMessage);
                    return; // Don't throw, just show retry UI
                } else {
                    throw new Error(errorMessage);
                }
            }

            this.gameState = data.game;
            wordInput.value = '';
            this.updateGameDisplay();
            
        } catch (error) {
            console.error('Error submitting word:', error);
            alert('Failed to submit word: ' + error.message);
        } finally {
            document.getElementById('submit-word-btn').disabled = false;
        }
    }

    async submitVote(agentIndex) {
        try {
            const response = await fetch(`/api/game/${this.gameId}/vote`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    suspectedImposterIndex: agentIndex + 1 // Convert to 1-based indexing
                })
            });

            const data = await response.json();
            
            if (!data.success) {
                throw new Error(data.error || 'Failed to submit vote');
            }

            this.stopPolling();
            this.showResults(data.result);
            
        } catch (error) {
            console.error('Error submitting vote:', error);
            alert('Failed to submit vote: ' + error.message);
        }
    }

    async submitGuess() {
        const guessInput = document.getElementById('guess-input');
        const guess = guessInput.value.trim();

        if (!guess) {
            alert('Please enter your guess');
            return;
        }

        try {
            const response = await fetch(`/api/game/${this.gameId}/vote`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    guessedWord: guess
                })
            });

            const data = await response.json();
            
            if (!data.success) {
                throw new Error(data.error || 'Failed to submit guess');
            }

            this.stopPolling();
            this.showResults(data.result);
            
        } catch (error) {
            console.error('Error submitting guess:', error);
            alert('Failed to submit guess: ' + error.message);
        }
    }

    async pollGameState() {
        if (!this.gameId || this.isShowingError) return;

        try {
            const response = await fetch(`/api/game/${this.gameId}/status`);
            const data = await response.json();
            
            if (data.success && data.game) {
                this.gameState = data.game;
                this.updateGameDisplay();
            }
        } catch (error) {
            console.error('Error polling game state:', error);
        }
    }

    startPolling() {
        this.stopPolling();
        this.pollInterval = setInterval(() => {
            this.pollGameState();
        }, 2000); // Poll every 2 seconds
    }

    stopPolling() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
        }
    }

    updateGameDisplay() {
        if (!this.gameState) return;

        // Update round info
        document.getElementById('round-info').textContent = 
            `Round ${this.gameState.currentRound} of ${this.gameState.maxRounds}`;

        // Update role info
        const roleInfo = document.getElementById('role-info');
        if (this.gameState.humanIsImposter) {
            roleInfo.textContent = '🕵️ You are the IMPOSTER';
            roleInfo.className = 'role-imposter';
        } else {
            roleInfo.textContent = '🎯 Find the imposter';
            roleInfo.className = 'role-normal';
        }

        // Update secret word display
        this.updateSecretWordDisplay();

        // Update player words
        this.updatePlayerWords();

        // Update game actions based on state
        this.updateGameActions();
    }

    updateSecretWordDisplay() {
        const secretWordBox = document.getElementById('secret-word-display');
        const secretWordText = document.getElementById('secret-word-text');
        
        if (this.gameState.humanIsImposter) {
            // Hide secret word if human is imposter
            secretWordBox.classList.add('hidden');
        } else {
            // Show secret word if human is not imposter
            secretWordBox.classList.remove('hidden');
            if (this.gameState.secretWord) {
                secretWordText.textContent = this.gameState.secretWord;
            }
        }
    }

    updatePlayerWords() {
        const playerMappings = [
            { containerId: 'human-words', playerId: 'human' },
            { containerId: 'ai1-words', playerId: 'ai-1' },
            { containerId: 'ai2-words', playerId: 'ai-2' },
            { containerId: 'ai3-words', playerId: 'ai-3' }
        ];

        playerMappings.forEach(mapping => {
            const container = document.getElementById(mapping.containerId);
            const player = this.gameState.players.find(p => p.id === mapping.playerId);
            
            if (player && container) {
                container.innerHTML = player.words.map(word => 
                    `<div class="word-item">${word}</div>`
                ).join('');
            }
        });

        // Highlight current player
        document.querySelectorAll('.player').forEach(player => {
            player.classList.remove('current-turn');
        });

        if (this.gameState.currentPlayer) {
            const currentPlayerContainer = this.getCurrentPlayerContainer(this.gameState.currentPlayer.id);
            if (currentPlayerContainer) {
                currentPlayerContainer.classList.add('current-turn');
            }
        }
    }

    getCurrentPlayerContainer(playerId) {
        const mappings = {
            'human': document.querySelector('.human-player'),
            'ai-1': document.querySelectorAll('.ai-player')[0],
            'ai-2': document.querySelectorAll('.ai-player')[1],
            'ai-3': document.querySelectorAll('.ai-player')[2]
        };
        return mappings[playerId];
    }

    updateGameActions() {
        // Hide all action sections first
        document.getElementById('word-input-section').classList.add('hidden');
        document.getElementById('waiting-section').classList.add('hidden');
        document.getElementById('voting-section').classList.add('hidden');
        document.getElementById('error-section').classList.add('hidden');
        
        // Get the game action container
        const gameAction = document.querySelector('.game-action');

        if (this.gameState.status === 'playing') {
            const currentPlayer = this.gameState.currentPlayer;
            
            if (currentPlayer && currentPlayer.id === 'human') {
                // Human player's turn - add special styling
                gameAction.classList.add('your-turn');
                document.getElementById('word-input-section').classList.remove('hidden');
                
                const instruction = document.getElementById('turn-instruction');
                if (this.gameState.humanIsImposter) {
                    instruction.textContent = 'Say a word that might relate to the secret theme (you don\'t know the word!)';
                } else {
                    instruction.textContent = 'Say a word related to the secret word (but don\'t make it too obvious!)';
                }
            } else {
                // AI turn or waiting - remove special styling
                gameAction.classList.remove('your-turn');
                document.getElementById('waiting-section').classList.remove('hidden');
                
                const status = document.getElementById('ai-status');
                if (currentPlayer) {
                    status.textContent = `${currentPlayer.name} is thinking...`;
                } else {
                    status.textContent = 'Processing AI responses...';
                }
            }
        } else if (this.gameState.status === 'voting') {
            // Add special styling for voting phase
            gameAction.classList.add('your-turn');
            document.getElementById('voting-section').classList.remove('hidden');
            
            if (this.gameState.humanIsImposter) {
                document.getElementById('word-guess').classList.remove('hidden');
                document.getElementById('imposter-vote').classList.add('hidden');
            } else {
                document.getElementById('imposter-vote').classList.remove('hidden');
                document.getElementById('word-guess').classList.add('hidden');
            }
        } else {
            // Remove special styling for other states
            gameAction.classList.remove('your-turn');
        }
    }

    showResults(result) {
        this.showScreen('results-screen');

        // Determine result message
        let resultMessage = '';
        let resultClass = '';

        if (result.winner === 'human') {
            resultMessage = '🎉 You Win!';
            resultClass = 'winner';
        } else if (result.winner === 'imposter') {
            resultMessage = '🕵️ Imposter Wins!';
            resultClass = this.gameState.humanIsImposter ? 'winner' : 'loser';
        } else {
            resultMessage = '🤖 AI Agents Win!';
            resultClass = 'loser';
        }

        document.getElementById('game-result').textContent = resultMessage;
        document.getElementById('game-result').className = resultClass;

        // Show secret word
        document.getElementById('revealed-word').textContent = result.secretWord;

        // Show imposter
        const imposterNames = ['You', 'Agent 1', 'Agent 2', 'Agent 3'];
        document.getElementById('revealed-imposter').textContent = 
            imposterNames[result.imposterIndex] || 'Unknown';

        // Show all words
        const wordsSummary = document.getElementById('words-summary');
        const playerNames = ['You', 'Agent 1', 'Agent 2', 'Agent 3'];
        
        wordsSummary.innerHTML = Object.entries(result.allWords).map(([playerId, words]) => {
            const playerIndex = ['human', 'ai-1', 'ai-2', 'ai-3'].indexOf(playerId);
            const playerName = playerNames[playerIndex] || playerId;
            
            return `
                <div class="player-words">
                    <h4>${playerName}:</h4>
                    <div class="words">${words.join(', ')}</div>
                </div>
            `;
        }).join('');
    }

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenId).classList.add('active');
    }

    showLoading(show) {
        const loading = document.getElementById('loading');
        const startBtn = document.getElementById('start-game-btn');
        
        if (show) {
            loading.classList.remove('hidden');
            startBtn.style.display = 'none';
        } else {
            loading.classList.add('hidden');
            startBtn.style.display = 'block';
        }
    }

    resetGame() {
        this.stopPolling();
        this.gameId = null;
        this.gameState = null;
        this.isShowingError = false; // Clear error flag
        
        // Clear inputs
        document.getElementById('word-input').value = '';
        document.getElementById('guess-input').value = '';
        
        // Reset button states
        document.getElementById('submit-word-btn').disabled = false;
        
        this.showScreen('start-screen');
    }

    showAIError(errorMessage) {
        // Set error flag to prevent polling interference
        this.isShowingError = true;
        
        // Update error message
        document.getElementById('error-message').textContent = errorMessage;
        
        // Hide waiting section and show error section
        document.getElementById('waiting-section').classList.add('hidden');
        document.getElementById('error-section').classList.remove('hidden');
        
        // Update game action styling
        const gameAction = document.querySelector('.game-action');
        gameAction.classList.add('your-turn');
    }

    async retryAITurn() {
        try {
            // Disable retry button
            document.getElementById('retry-btn').disabled = true;
            
            // Show waiting section again
            document.getElementById('error-section').classList.add('hidden');
            document.getElementById('waiting-section').classList.remove('hidden');
            
            // Try to continue the game by making the same API call that failed
            const response = await fetch(`/api/game/${this.gameId}/retry`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const data = await response.json();
            
            if (data.success) {
                this.isShowingError = false; // Clear error flag
                this.gameState = data.game;
                this.updateGameDisplay();
            } else {
                throw new Error(data.error || 'Retry failed');
            }
            
        } catch (error) {
            console.error('Error retrying AI turn:', error);
            this.showAIError('Retry failed: ' + error.message);
        } finally {
            document.getElementById('retry-btn').disabled = false;
        }
    }

    async skipAgent() {
        try {
            // Disable skip button
            document.getElementById('skip-agent-btn').disabled = true;
            
            // Show waiting section
            document.getElementById('error-section').classList.add('hidden');
            document.getElementById('waiting-section').classList.remove('hidden');
            
            // Skip the current failing agent
            const response = await fetch(`/api/game/${this.gameId}/skip`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const data = await response.json();
            
            if (data.success) {
                this.isShowingError = false; // Clear error flag
                this.gameState = data.game;
                this.updateGameDisplay();
            } else {
                throw new Error(data.error || 'Skip failed');
            }
            
        } catch (error) {
            console.error('Error skipping agent:', error);
            this.showAIError('Skip failed: ' + error.message);
        } finally {
            document.getElementById('skip-agent-btn').disabled = false;
        }
    }
}

// Initialize the game when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new EigenImposterGame();
});