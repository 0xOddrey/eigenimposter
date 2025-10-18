#!/bin/bash

# EigenImposter Setup Script
# This script sets up the development environment for EigenImposter

set -e

echo "🎮 EigenImposter Setup Script"
echo "============================="

# Check Node.js version
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 18 or higher."
    echo "Visit: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18 or higher is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) found"

# Check npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm not found. Please install npm."
    exit 1
fi

echo "✅ npm $(npm -v) found"

# Check Docker
if ! command -v docker &> /dev/null; then
    echo "❌ Docker not found. Please install Docker:"
    echo "Visit: https://docs.docker.com/get-docker/"
    exit 1
fi

echo "✅ Docker found"

# Install EigenX CLI if not present
if ! command -v eigenx &> /dev/null; then
    echo "📦 Installing EigenX CLI..."
    
    if [[ "$OSTYPE" == "linux-gnu"* ]] || [[ "$OSTYPE" == "darwin"* ]]; then
        curl -fsSL https://eigenx-scripts.s3.us-east-1.amazonaws.com/install-eigenx.sh | bash
    else
        echo "⚠️  Please install EigenX CLI manually:"
        echo "Visit: https://docs.eigencloud.xyz/products/eigencompute/quickstart"
        echo "Then run this script again."
        exit 1
    fi
    
    # Reload shell to pick up eigenx
    export PATH="$HOME/.local/bin:$PATH"
    
    if command -v eigenx &> /dev/null; then
        echo "✅ EigenX CLI installed successfully"
    else
        echo "⚠️  EigenX CLI installation may require a shell restart."
        echo "Please restart your terminal and run this script again."
        exit 1
    fi
else
    echo "✅ EigenX CLI found"
fi

echo "📦 Installing npm dependencies..."
npm install

echo "🔧 Setting up environment..."

# Create .env from template if it doesn't exist
if [ ! -f ".env" ]; then
    cp .env.example .env
    echo "✅ Created .env file from template"
    echo "⚠️  Please edit .env file and set your EIGENAI_API_KEY"
else
    echo "✅ .env file already exists"
fi

# Create necessary directories
mkdir -p logs
mkdir -p dist

echo "🏗️  Building application..."
npm run build

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit .env file and set your EIGENAI_API_KEY"
echo "2. Authenticate with EigenX: eigenx auth login"
echo "3. Deploy to TEE: ./scripts/deploy.sh"
echo ""
echo "For local development:"
echo "npm run dev"
echo ""
echo "For deployment:"
echo "./scripts/deploy.sh"