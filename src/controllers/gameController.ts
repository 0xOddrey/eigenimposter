import { Request, Response } from 'express';
import { GameService } from '../services/gameService';
import { WordSubmission, VoteSubmission } from '../types/game';

export class GameController {
  private gameService: GameService;

  constructor() {
    this.gameService = new GameService();
    
    // Clean up old games every hour
    setInterval(() => {
      this.gameService.cleanupOldGames();
    }, 60 * 60 * 1000);
  }

  startGame = async (req: Request, res: Response): Promise<void> => {
    try {
      const game = await this.gameService.createGame();
      
      // Return game state with secret word visible to human if they're not the imposter
      const humanPlayer = game.players.find(p => p.type === 'human');
      const humanIsImposter = humanPlayer?.isImposter || false;
      
      const publicGameState = {
        id: game.id,
        status: game.status,
        secretWord: humanIsImposter ? undefined : game.secretWord, // Show secret word if human is NOT imposter
        currentRound: game.currentRound,
        maxRounds: game.maxRounds,
        currentPlayerIndex: game.currentPlayerIndex,
        players: game.players.map(player => ({
          id: player.id,
          name: player.name,
          type: player.type,
          isImposter: player.type === 'human' ? player.isImposter : undefined, // Only reveal to human
          words: player.words,
          hasVoted: player.hasVoted
        })),
        humanIsImposter,
        createdAt: game.createdAt,
        updatedAt: game.updatedAt
      };

      res.json({
        success: true,
        game: publicGameState
      });
    } catch (error) {
      console.error('Error starting game:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to start game'
      });
    }
  };

  submitWord = async (req: Request, res: Response): Promise<void> => {
    try {
      const { gameId } = req.params;
      const { word } = req.body;

      if (!word || typeof word !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Word is required'
        });
        return;
      }

      const submission: WordSubmission = {
        playerId: 'human', // Always human player for this endpoint
        word: word.trim(),
        round: 0 // Will be determined by game service
      };

      const updatedGame = await this.gameService.submitWord(gameId!, submission);
      
      // Return public game state
      const publicGameState = this.getPublicGameState(updatedGame);

      res.json({
        success: true,
        game: publicGameState
      });
    } catch (error) {
      console.error('Error submitting word:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to submit word'
      });
    }
  };

  submitVote = async (req: Request, res: Response): Promise<void> => {
    try {
      const { gameId } = req.params;
      const { suspectedImposterIndex, guessedWord } = req.body;

      const submission: VoteSubmission = {
        playerId: 'human',
        suspectedImposterIndex,
        guessedWord
      };

      const result = await this.gameService.submitVote(gameId!, submission);

      res.json({
        success: true,
        result
      });
    } catch (error) {
      console.error('Error submitting vote:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to submit vote'
      });
    }
  };

  getGameStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { gameId } = req.params;
      const game = this.gameService.getGame(gameId!);

      if (!game) {
        res.status(404).json({
          success: false,
          error: 'Game not found'
        });
        return;
      }

      const publicGameState = this.getPublicGameState(game);

      res.json({
        success: true,
        game: publicGameState
      });
    } catch (error) {
      console.error('Error getting game status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get game status'
      });
    }
  };

  retryAITurn = async (req: Request, res: Response): Promise<void> => {
    try {
      const { gameId } = req.params;
      const game = this.gameService.getGame(gameId!);

      if (!game) {
        res.status(404).json({
          success: false,
          error: 'Game not found'
        });
        return;
      }

      if (game.status !== 'playing') {
        res.status(400).json({
          success: false,
          error: 'Game is not in playing state'
        });
        return;
      }

      // Try to process the current AI turn again
      await this.gameService.processAITurn(game);
      
      const publicGameState = this.getPublicGameState(game);

      res.json({
        success: true,
        game: publicGameState
      });
    } catch (error) {
      console.error('Error retrying AI turn:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to retry AI turn'
      });
    }
  };

  skipAgent = async (req: Request, res: Response): Promise<void> => {
    try {
      const { gameId } = req.params;
      const updatedGame = await this.gameService.skipCurrentAgent(gameId!);
      
      const publicGameState = this.getPublicGameState(updatedGame);

      res.json({
        success: true,
        game: publicGameState
      });
    } catch (error) {
      console.error('Error skipping agent:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to skip agent'
      });
    }
  };

  healthCheck = (req: Request, res: Response): void => {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.GAME_VERSION_PUBLIC || '1.0.0'
    });
  };

  private getPublicGameState(game: any) {
    const humanPlayer = game.players.find((p: any) => p.type === 'human');
    const humanIsImposter = humanPlayer?.isImposter || false;
    
    return {
      id: game.id,
      status: game.status,
      secretWord: humanIsImposter ? undefined : game.secretWord, // Show secret word if human is NOT imposter
      currentRound: game.currentRound,
      maxRounds: game.maxRounds,
      currentPlayerIndex: game.currentPlayerIndex,
      players: game.players.map((player: any) => ({
        id: player.id,
        name: player.name,
        type: player.type,
        isImposter: player.type === 'human' ? player.isImposter : undefined,
        words: player.words,
        hasVoted: player.hasVoted
      })),
      humanIsImposter,
      currentPlayer: this.gameService.getCurrentPlayer(game),
      winner: game.winner,
      createdAt: game.createdAt,
      updatedAt: game.updatedAt
    };
  }
}