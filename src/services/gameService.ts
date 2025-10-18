import { GameState, Player, GameConfig, WordSubmission, VoteSubmission, GameResult } from '../types/game';
import { EigenAIService } from './eigenai';
import { WordService } from './wordService';
import { v4 as uuidv4 } from 'uuid';

export class GameService {
  private games: Map<string, GameState> = new Map();
  private eigenAI: EigenAIService;
  private wordService: WordService;
  private config: GameConfig;

  constructor() {
    this.eigenAI = new EigenAIService();
    this.wordService = new WordService();
    this.config = {
      maxRounds: parseInt(process.env.GAME_ROUNDS || '3'),
      aiAgentCount: parseInt(process.env.AI_AGENT_COUNT || '3'),
      wordDifficulty: (process.env.WORD_DIFFICULTY as 'easy' | 'medium' | 'hard') || 'medium',
      timeoutMs: parseInt(process.env.AI_RESPONSE_TIMEOUT || '30000')
    };
  }

  async createGame(): Promise<GameState> {
    const gameId = uuidv4();
    const secretWord = await this.eigenAI.generateSecretWord();
    
    // Create players: 1 human + 3 AI agents
    const players: Player[] = [
      {
        id: 'human',
        name: 'Human Player',
        type: 'human',
        isImposter: false,
        words: [],
        hasVoted: false
      }
    ];

    // Add AI agents
    for (let i = 1; i <= this.config.aiAgentCount; i++) {
      players.push({
        id: `ai-${i}`,
        name: `Agent ${i}`,
        type: 'ai',
        isImposter: false,
        words: [],
        hasVoted: false
      });
    }

    // Randomly select imposter
    const imposterIndex = Math.floor(Math.random() * players.length);
    players[imposterIndex]!.isImposter = true;

    const game: GameState = {
      id: gameId,
      status: 'playing',
      secretWord,
      currentRound: 1,
      maxRounds: this.config.maxRounds,
      currentPlayerIndex: 0,
      players,
      imposterIndex,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.games.set(gameId, game);
    return game;
  }

  async submitWord(gameId: string, submission: WordSubmission): Promise<GameState> {
    const game = this.games.get(gameId);
    if (!game) {
      throw new Error('Game not found');
    }

    if (game.status !== 'playing') {
      throw new Error('Game is not in playing state');
    }

    const player = game.players.find(p => p.id === submission.playerId);
    if (!player) {
      throw new Error('Player not found');
    }

    // Validate word submission
    if (!this.isValidWord(submission.word)) {
      throw new Error('Invalid word submission');
    }

    // Add word to player's list
    player.words.push(submission.word.toLowerCase());
    game.updatedAt = new Date();

    // Move to next player
    game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;

    // If all players have submitted for this round, move to next round or voting
    if (this.allPlayersSubmittedForRound(game)) {
      if (game.currentRound >= game.maxRounds) {
        game.status = 'voting';
        game.currentPlayerIndex = 0; // Reset for voting
      } else {
        game.currentRound++;
        game.currentPlayerIndex = 0;
      }
    }

    // If it's an AI player's turn, generate their response
    if (game.status === 'playing') {
      const currentPlayer = game.players[game.currentPlayerIndex];
      if (currentPlayer?.type === 'ai') {
        await this.processAITurn(game);
      }
    }

    this.games.set(gameId, game);
    return game;
  }

  async processAITurn(game: GameState): Promise<void> {
    const currentPlayer = game.players[game.currentPlayerIndex];
    if (!currentPlayer || currentPlayer.type !== 'ai') {
      return;
    }

    try {
      const secretWordForPrompt = currentPlayer.isImposter ? null : game.secretWord;
      const secretWordForBlocking = game.secretWord; // Always pass real secret word for blocking
      const allPreviousWords = game.players.map(p => p.words);
      
      const response = await this.eigenAI.generateAIResponse(
        currentPlayer.id,
        secretWordForPrompt,
        currentPlayer.isImposter,
        game.currentRound,
        currentPlayer.words,
        allPreviousWords,
        secretWordForBlocking
      );

      currentPlayer.words.push(response.word);
      game.updatedAt = new Date();

      // Move to next player
      game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;

      // Check if round/game is complete
      if (this.allPlayersSubmittedForRound(game)) {
        if (game.currentRound >= game.maxRounds) {
          game.status = 'voting';
          game.currentPlayerIndex = 0;
        } else {
          game.currentRound++;
          game.currentPlayerIndex = 0;
        }
      }

      // Continue with next AI if needed
      if (game.status === 'playing') {
        const nextPlayer = game.players[game.currentPlayerIndex];
        if (nextPlayer?.type === 'ai') {
          await this.processAITurn(game);
        }
      }
    } catch (error) {
      console.error('Error processing AI turn:', error);
      // Don't add any word - let the error propagate to show EigenAI failure
      throw new Error(`AI Agent ${currentPlayer.id} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async submitVote(gameId: string, submission: VoteSubmission): Promise<GameResult> {
    const game = this.games.get(gameId);
    if (!game) {
      throw new Error('Game not found');
    }

    if (game.status !== 'voting') {
      throw new Error('Game is not in voting state');
    }

    const humanPlayer = game.players.find(p => p.type === 'human');
    if (!humanPlayer) {
      throw new Error('Human player not found');
    }

    if (humanPlayer.isImposter) {
      // Human is imposter - they need to guess the word
      if (!submission.guessedWord) {
        throw new Error('Imposter must guess the secret word');
      }
      game.imposterGuess = submission.guessedWord.toLowerCase();
    } else {
      // Human is not imposter - they need to identify the imposter
      if (submission.suspectedImposterIndex === undefined) {
        throw new Error('Must vote for suspected imposter');
      }
      game.humanVote = submission.suspectedImposterIndex;
    }

    humanPlayer.hasVoted = true;
    game.status = 'finished';
    game.updatedAt = new Date();

    const result = this.calculateGameResult(game);
    game.winner = result.winner;

    this.games.set(gameId, game);
    return result;
  }

  private calculateGameResult(game: GameState): GameResult {
    const humanPlayer = game.players.find(p => p.type === 'human')!;
    const allWords = game.players.reduce((acc, player) => {
      acc[player.id] = player.words;
      return acc;
    }, {} as { [playerId: string]: string[] });

    if (humanPlayer.isImposter) {
      // Human is imposter - check if they guessed the word correctly
      const guessedCorrectly = game.imposterGuess === game.secretWord.toLowerCase();
      return {
        winner: guessedCorrectly ? 'imposter' : 'ai',
        secretWord: game.secretWord,
        imposterIndex: game.imposterIndex,
        imposterGuess: game.imposterGuess,
        allWords
      };
    } else {
      // Human is not imposter - check if they identified the imposter correctly
      const identifiedCorrectly = game.humanVote === game.imposterIndex;
      return {
        winner: identifiedCorrectly ? 'human' : 'ai',
        secretWord: game.secretWord,
        imposterIndex: game.imposterIndex,
        humanVote: game.humanVote,
        allWords
      };
    }
  }

  getGame(gameId: string): GameState | undefined {
    return this.games.get(gameId);
  }

  getCurrentPlayer(game: GameState): Player | undefined {
    return game.players[game.currentPlayerIndex];
  }

  private allPlayersSubmittedForRound(game: GameState): boolean {
    return game.players.every(player => player.words.length >= game.currentRound);
  }

  private isValidWord(word: string): boolean {
    return /^[a-zA-Z]+$/.test(word) && word.length > 0 && word.length <= 20;
  }

  async skipCurrentAgent(gameId: string): Promise<GameState> {
    const game = this.games.get(gameId);
    if (!game) {
      throw new Error('Game not found');
    }

    if (game.status !== 'playing') {
      throw new Error('Game is not in playing state');
    }

    const currentPlayer = game.players[game.currentPlayerIndex];
    if (!currentPlayer || currentPlayer.type !== 'ai') {
      throw new Error('Current player is not an AI agent');
    }

    // Add a fallback word for the skipped agent
    const fallbackWords = ['skip', 'pass', 'unknown', 'mystery'];
    const usedWords = game.players.flatMap(p => p.words).filter(Boolean);
    const availableFallbacks = fallbackWords.filter(word => !usedWords.includes(word));
    const fallbackWord = availableFallbacks[0] || 'skip';
    
    currentPlayer.words.push(fallbackWord);
    game.updatedAt = new Date();

    console.log(`⏭️ Skipped agent ${currentPlayer.id}, added fallback word: "${fallbackWord}"`);

    // Move to next player
    game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;

    // Check if round/game is complete
    if (this.allPlayersSubmittedForRound(game)) {
      if (game.currentRound >= game.maxRounds) {
        game.status = 'voting';
        game.currentPlayerIndex = 0;
      } else {
        game.currentRound++;
        game.currentPlayerIndex = 0;
      }
    }

    // Continue with next AI if needed
    if (game.status === 'playing') {
      const nextPlayer = game.players[game.currentPlayerIndex];
      if (nextPlayer?.type === 'ai') {
        await this.processAITurn(game);
      }
    }

    this.games.set(gameId, game);
    return game;
  }

  // Clean up old games (called periodically)
  cleanupOldGames(): void {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
    
    for (const [gameId, game] of this.games.entries()) {
      if (game.updatedAt < cutoff) {
        this.games.delete(gameId);
      }
    }
  }
}