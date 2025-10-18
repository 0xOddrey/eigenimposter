# EigenAI Testing Guide

## Overview
This document provides testing instructions for EigenAI integration.

## API Documentation
See: https://docs.eigencloud.xyz/products/eigenai/eigenai-overview

## Testing the EigenAI API

### Prerequisites
- Valid EigenAI API key (set in .env file)
- curl or similar HTTP client

### Basic API Test
```bash
curl -X POST https://eigenai.eigencloud.xyz/v1/chat/completions \
-H "X-API-Key: YOUR_API_KEY_HERE" \
-H "Content-Type: application/json" \
-d '{
  "model": "gpt-oss-120b-f16",
  "max_tokens": 120,
  "seed": 42,
  "messages": [{"role": "user", "content": "Write a story about programming"}]
}' | jq
```

⚠️ **Security Note**: Never commit real API keys to version control.

### Expected Response Format
```json
{
  "id": "chatcmpl-eigenai-llama-XXXXXXXXXX",
  "created": 1234567890,
  "model": "gpt-oss-120b-f16",
  "system_fingerprint": "eigenai-llama@0.1.0+eigenai-llama",
  "object": "chat.completion",
  "usage": {
    "completion_tokens": 120,
    "prompt_tokens": 72,
    "total_tokens": 192
  },
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Generated content here..."
      },
      "finish_reason": "length"
    }
  ],
  "signature": "cryptographic_signature_here"
}
```

## Game Testing

### Local Development Testing
```bash
# Start development server
npm run dev

# Access game at http://localhost:3000
```

### Production Testing
```bash
# After deployment
eigenx app info
eigenx app logs
```

## Troubleshooting

### Common Issues
1. **API Key Error**: Ensure EIGENAI_API_KEY is set in .env
2. **Network Issues**: Check EigenAI service status
3. **Rate Limits**: Monitor API usage quotas