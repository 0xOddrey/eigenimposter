# 🕵️ EigenImposter

A psychedelic social deduction game powered by EigenAI where humans and AI agents try to identify the imposter among them. Built for EigenCompute with verifiable, fair gameplay in a Trusted Execution Environment.

## 🎮 Game Overview

**EigenImposter** is a multiplayer social deduction game featuring:

- **Players**: 1 human + 3 AI agents
- **Setup**: A secret word is randomly selected and given to 3 players, while 1 player (the imposter) doesn't know the word
- **Gameplay**: Each player takes turns saying one word associated with the secret word (3 rounds total)
- **Objective**: 
  - **If human is NOT the imposter**: Guess which AI agent (1, 2, or 3) is the imposter
  - **If human IS the imposter**: Guess what the secret word is without revealing you're the imposter

## 🏆 How to Win

- **Human (when not imposter)**: Correctly identify which AI agent is the imposter
- **Human (when imposter)**: Correctly guess the secret word
- **AI Agents**: Work together to avoid detection if they're not the imposter, or blend in if they are

## 🛠️ Technology Stack

- **Runtime**: EigenX TEE (Trusted Execution Environment)
- **AI**: EigenAI API for verifiable AI responses
- **Language**: TypeScript/Node.js
- **Deployment**: EigenCompute via EigenX CLI
- **Frontend**: Vanilla JavaScript with psychedelic CSS animations

## 🔒 Security Features

- **TEE Isolation**: Game logic runs in hardware-isolated environment
- **Verifiable Execution**: All game actions are cryptographically verifiable
- **Fair Play**: AI responses generated in secure environment prevent cheating
- **Private State**: Game state encrypted within TEE
- **API Key Security**: EigenAI keys secured in encrypted TEE environment

## 📋 Prerequisites

### Required
1. **EigenAI API Key**: Get from [eigenai.eigencloud.xyz](https://eigenai.eigencloud.xyz)
2. **EigenX CLI**: Install from [EigenX documentation](https://docs.eigencloud.xyz/products/eigencompute/quickstart)
3. **Docker**: Required for containerization
4. **Allowlisted Account**: Submit onboarding request for EigenX access

### For Deployment
- **Mainnet ETH**: For deployment transactions
- **Sepolia testnet ETH**: For testing (optional)

## 🚀 Quick Start

### 1. Install EigenX CLI

```bash
# macOS/Linux
curl -fsSL https://tools.eigencloud.xyz | bash

# Windows
curl -fsSL https://eigenx-scripts.s3.us-east-1.amazonaws.com/install-eigenx.ps1 | powershell -
```

### 2. Authenticate with EigenX

```bash
# Option 1: Use existing private key
eigenx auth login

# Option 2: Generate new private key
eigenx auth generate --store

# Check your address and ensure you have ETH
eigenx auth whoami
```

### 3. Setup Environment

```bash
# Clone the repository
git clone <your-repo-url>
cd eigenimposter

# Copy environment template
cp .env.example .env

# Edit .env with your EigenAI API key
# ⚠️ CRITICAL: Set EIGENAI_API_KEY with your real API key
```

### 4. Deploy to EigenCompute

```bash
# Use the deployment script (recommended)
chmod +x scripts/deploy.sh
./scripts/deploy.sh

# Or deploy manually
eigenx app deploy
```

### 5. Access Your Game

```bash
# View app information and URL
eigenx app info

# Monitor deployment logs
eigenx app logs

# Update app after changes
eigenx app upgrade
```

## ⚙️ Environment Configuration

### Required Variables

Create a `.env` file based on `.env.example`:

```env
# EigenAI Configuration (REQUIRED)
EIGENAI_API_KEY=sk-your-actual-api-key-here
EIGENAI_BASE_URL=https://eigenai.eigencloud.xyz/v1
EIGENAI_MODEL=gpt-oss-120b-f16

# Application Configuration
APP_PORT=3000
NODE_ENV=production

# Game Configuration
GAME_ROUNDS=3
AI_AGENT_COUNT=3
WORD_DIFFICULTY=medium

# Public variables (visible to users for transparency)
NETWORK_PUBLIC=mainnet
GAME_VERSION_PUBLIC=1.0.0
```

### TEE Variables (Automatic)

When deployed to EigenCompute, these are automatically set:

- `MNEMONIC`: KMS-generated mnemonic for cryptographic operations
- Platform-specific configurations

## 🎯 Game Flow

### 1. Initialization
- Random word selected from curated word list
- Random player assigned as imposter (human or one AI agent)
- All non-imposter players receive the secret word

### 2. Gameplay Rounds (3 total)
- Players take turns in random order
- Each must say exactly one word related to the secret word
- Imposter tries to blend in without knowing the word
- Mobile-friendly 2x2 grid interface for easy play

### 3. Voting Phase
- **Human votes**: Select which AI agent they think is the imposter
- **Human (if imposter)**: Guess the secret word

### 4. Results
- Reveal imposter identity and secret word
- Display all words played by each player
- Determine winner based on game rules

## 🔐 Security Best Practices

### API Key Management

⚠️ **CRITICAL SECURITY PRACTICES**:

1. **Never commit real API keys to version control**
2. **Use .env files** (already gitignored)
3. **Rotate API keys regularly**
4. **Monitor API usage** for unexpected activity
5. **Use environment-specific keys** (dev/staging/prod)

### Deployment Security

- API keys are encrypted within the TEE
- All game logic runs in isolated environment
- Cryptographic verification of all actions
- No external access to sensitive game state

### Local Development Security

```bash
# Use development API keys for local testing
NODE_ENV=development npm run dev

# Never use production keys locally
# Create separate dev keys if needed
```

## 🛠️ Development

### Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Access at http://localhost:3000
```

### Building

```bash
# Build TypeScript
npm run build

# Run built application
npm start
```

### Testing

```bash
# Run tests
npm test

# Lint code
npm run lint

# Format code
npm run format
```

## 📡 API Endpoints

- `GET /` - Game interface (mobile-optimized)
- `GET /health` - Health check endpoint
- `POST /api/game/start` - Initialize new game
- `POST /api/game/:gameId/word` - Submit word for current turn
- `POST /api/game/:gameId/vote` - Submit final vote/guess
- `GET /api/game/:gameId/status` - Get current game state
- `POST /api/game/:gameId/retry` - Retry failed AI turn
- `POST /api/game/:gameId/skip` - Skip problematic AI agent

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Human Player  │    │   EigenAI API   │    │  EigenX TEE     │
│                 │    │                 │    │                 │
│  Web Interface  │◄──►│  3 AI Agents    │◄──►│  Game Logic     │
│   (Mobile UI)   │    │  (Verifiable)   │    │   (Encrypted)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                ▲                        ▲
                                │                        │
                         ┌─────────────────┐    ┌─────────────────┐
                         │  EigenCompute   │    │ Cryptographic   │
                         │    Network      │    │  Verification   │
                         └─────────────────┘    └─────────────────┘
```

## 🎨 Features

### Visual Design
- **Psychedelic 60s/70s aesthetic** inspired by Austin Powers
- **Mobile-friendly 2x2 grid** for player cards
- **Animated borders and shadows** for current player
- **Groovy background effects** with tie-dye patterns
- **Responsive design** for all screen sizes

### Gameplay Features
- **Error handling** with retry/skip options for AI failures
- **Real-time updates** via polling
- **Configurable word difficulty**
- **Mobile-optimized interface**
- **Verifiable AI responses**

## 🔧 Troubleshooting

### Common Issues

#### API Key Errors
```bash
# Check if API key is set
echo $EIGENAI_API_KEY

# Verify key format (should start with 'sk-')
# Get new key from: https://eigenai.eigencloud.xyz
```

#### Deployment Issues
```bash
# Check EigenX authentication
eigenx auth whoami

# Verify Docker is running
docker info

# Check deployment logs
eigenx app logs
```

#### Game Issues
- **AI Agent Timeout**: Use retry button or skip agent
- **Network Issues**: Check EigenAI service status
- **Mobile Issues**: Ensure responsive design is working

### Getting Help

1. **Check logs**: `eigenx app logs`
2. **Review environment**: Verify all required variables are set
3. **Test API**: Use testing.md for EigenAI API tests
4. **Documentation**: [EigenX Docs](https://docs.eigencloud.xyz)

## 📚 Additional Resources

- **EigenAI Documentation**: [eigenai.eigencloud.xyz](https://eigenai.eigencloud.xyz)
- **EigenX Documentation**: [docs.eigencloud.xyz](https://docs.eigencloud.xyz)
- **Testing Guide**: See `testing.md`
- **Deployment Script**: See `scripts/deploy.sh`

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. **Ensure no secrets are committed**
5. Test thoroughly
6. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For issues and questions:
- **GitHub Issues**: [Create an issue](https://github.com/yourusername/eigenimposter/issues)
- **EigenX Support**: [docs.eigencloud.xyz](https://docs.eigencloud.xyz)
- **Security Issues**: Please report privately

---

**⚠️ Security Reminder**: This game handles API keys and runs in a TEE environment. Always follow security best practices and never commit secrets to version control.

Built with 💜 on EigenCompute - where verifiable AI meets groovy gameplay! 🌈✨