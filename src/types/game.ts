export interface Player {
  id: string;
  name: string;
  type: 'human' | 'ai';
  isImposter: boolean;
  words: string[];
  hasVoted: boolean;
}

export interface GameState {
  id: string;
  status: 'waiting' | 'playing' | 'voting' | 'finished';
  secretWord: string;
  currentRound: number;
  maxRounds: number;
  currentPlayerIndex: number;
  players: Player[];
  imposterIndex: number;
  humanVote?: number;
  imposterGuess?: string;
  winner?: 'human' | 'ai' | 'imposter';
  createdAt: Date;
  updatedAt: Date;
}

export interface AIResponse {
  word: string;
  reasoning?: string;
}

export interface GameConfig {
  maxRounds: number;
  aiAgentCount: number;
  wordDifficulty: 'easy' | 'medium' | 'hard';
  timeoutMs: number;
}

export interface WordSubmission {
  playerId: string;
  word: string;
  round: number;
}

export interface VoteSubmission {
  playerId: string;
  suspectedImposterIndex?: number;
  guessedWord?: string;
}

export interface GameResult {
  winner: 'human' | 'ai' | 'imposter';
  secretWord: string;
  imposterIndex: number;
  humanVote?: number;
  imposterGuess?: string;
  allWords: { [playerId: string]: string[] };
}