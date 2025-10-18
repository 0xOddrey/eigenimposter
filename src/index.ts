import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import { GameController } from './controllers/gameController';

// Load environment variables
dotenv.config();

const app = express();
const port = parseInt(process.env.APP_PORT || '3000');

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, '../public')));

// Initialize controllers
const gameController = new GameController();

// Health check endpoint
app.get('/health', gameController.healthCheck);

// Game API routes
app.post('/api/game/start', gameController.startGame);
app.post('/api/game/:gameId/word', gameController.submitWord);
app.post('/api/game/:gameId/vote', gameController.submitVote);
app.get('/api/game/:gameId/status', gameController.getGameStatus);
app.post('/api/game/:gameId/retry', gameController.retryAITurn);
app.post('/api/game/:gameId/skip', gameController.skipAgent);

// Serve the main game interface
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  });
});

// Start server
app.listen(port, '0.0.0.0', () => {
  console.log(`🎮 EigenImposter server running on port ${port}`);
  console.log(`🔒 Running in TEE: ${process.env.MNEMONIC ? 'Yes' : 'No (development)'}`);
  console.log(`🤖 EigenAI configured: ${process.env.EIGENAI_API_KEY ? 'Yes' : 'No'}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('Received SIGINT, shutting down gracefully...');
  process.exit(0);
});

export default app;