#!/bin/bash

# EigenImposter Deployment Script
# This script deploys the EigenImposter game to EigenX TEE

set -e

echo "🎮 EigenImposter Deployment Script"
echo "=================================="

# Check if EigenX CLI is installed
if ! command -v eigenx &> /dev/null; then
    echo "❌ EigenX CLI not found. Please install it first:"
    echo "curl -fsSL https://eigenx-scripts.s3.us-east-1.amazonaws.com/install-eigenx.sh | bash"
    exit 1
fi

# Check if user is authenticated
if ! eigenx auth whoami &> /dev/null; then
    echo "❌ Not authenticated with EigenX. Please run:"
    echo "eigenx auth login"
    echo "or"
    echo "eigenx auth generate --store"
    exit 1
fi

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found. Creating from template..."
    cp .env.example .env
    echo "✅ Please edit .env file with your configuration before deploying"
    echo "   Especially set your EIGENAI_API_KEY"
    exit 1
fi

# Check if Docker is running
if ! docker info &> /dev/null; then
    echo "❌ Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if user is logged into Docker
if ! docker info | grep -q "Username"; then
    echo "⚠️  Please log into Docker:"
    echo "docker login"
    read -p "Press enter to continue after logging in..."
fi

echo "🔍 Checking environment..."

# Validate environment variables and security
source .env

# Check if API key is set
if [ -z "$EIGENAI_API_KEY" ]; then
    echo "❌ EIGENAI_API_KEY is not set in .env file"
    echo "   Copy .env.example to .env and set your API key"
    exit 1
fi

# Check if API key is still the placeholder
if [ "$EIGENAI_API_KEY" = "sk-your-eigenai-api-key-here" ] || [ "$EIGENAI_API_KEY" = "your_eigenai_api_key_here" ]; then
    echo "❌ EIGENAI_API_KEY is still set to placeholder value"
    echo "   Please set your real EigenAI API key in .env file"
    echo "   Get your key from: https://eigenai.eigencloud.xyz"
    exit 1
fi

# Validate API key format
if [[ ! "$EIGENAI_API_KEY" =~ ^sk-.+ ]]; then
    echo "❌ EIGENAI_API_KEY format appears invalid"
    echo "   EigenAI API keys should start with 'sk-'"
    echo "   Please check your key format"
    exit 1
fi

# Check if API key is suspiciously short (basic validation)
if [ ${#EIGENAI_API_KEY} -lt 20 ]; then
    echo "❌ EIGENAI_API_KEY appears too short"
    echo "   Please verify you have the complete API key"
    exit 1
fi

# Security check: only run git checks if in a git repository
if git rev-parse --git-dir >/dev/null 2>&1; then
    echo "🔍 Running git security checks..."
    
    # Check if .env is staged for commit
    if git diff --cached --name-only 2>/dev/null | grep -q "^\.env$"; then
        echo "❌ SECURITY WARNING: .env file is staged for commit"
        echo "   This would expose your API key publicly!"
        echo "   Run: git reset HEAD .env"
        exit 1
    fi

    # Scan for API keys in staged files
    if git diff --cached --name-only 2>/dev/null | xargs grep -l "sk-[a-zA-Z0-9]" 2>/dev/null; then
        echo "❌ SECURITY WARNING: Potential API key found in staged files"
        echo "   Review your staged changes and remove any API keys"
        echo "   Run: git status to see staged files"
        exit 1
    fi
    
    echo "✅ Git security checks passed"
else
    echo "ℹ️  Not in a git repository - skipping git security checks"
    echo "   Ensure you're not accidentally sharing API keys"
fi

echo "✅ Environment validated"

echo "🏗️  Building application..."

# Install dependencies and build
npm install
npm run build

echo "✅ Application built successfully"

echo "🚀 Deploying to EigenX TEE..."

# Deploy using EigenX CLI
eigenx app deploy

if [ $? -eq 0 ]; then
    echo ""
    echo "🎉 Deployment successful!"
    echo ""
    echo "Your EigenImposter game is now running in a Trusted Execution Environment!"
    echo ""
    echo "To check your app status:"
    echo "eigenx app info"
    echo ""
    echo "To view logs:"
    echo "eigenx app logs"
    echo ""
    echo "To update your app:"
    echo "eigenx app upgrade"
else
    echo "❌ Deployment failed. Check the error messages above."
    exit 1
fi