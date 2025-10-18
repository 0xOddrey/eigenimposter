# 🚀 EigenImposter Deployment Guide

## Quick Deployment Checklist

### Pre-Deployment ✅

- [ ] **EigenX CLI installed**: `eigenx --version`
- [ ] **Docker running**: `docker info`
- [ ] **Authenticated**: `eigenx auth whoami`
- [ ] **ETH balance**: Sufficient for deployment transactions
- [ ] **API key obtained**: From [eigenai.eigencloud.xyz](https://eigenai.eigencloud.xyz)

### Environment Setup ✅

- [ ] **Environment file**: `cp .env.example .env`
- [ ] **API key set**: `EIGENAI_API_KEY=sk-your-real-key`
- [ ] **Config validated**: Review all variables in `.env`
- [ ] **Security check**: No secrets in git staging area

### Deployment ✅

- [ ] **Run deployment**: `./scripts/deploy.sh`
- [ ] **Verify health**: `eigenx app info`
- [ ] **Check logs**: `eigenx app logs`
- [ ] **Test gameplay**: Access the provided URL

### Post-Deployment ✅

- [ ] **Game functional**: AI agents responding correctly
- [ ] **Mobile responsive**: Test on mobile devices
- [ ] **Error handling**: Retry/skip features working
- [ ] **Performance**: Acceptable response times

## Deployment Commands

### First Time Deployment
```bash
# 1. Setup environment
cp .env.example .env
# Edit .env with your API key

# 2. Deploy
chmod +x scripts/deploy.sh
./scripts/deploy.sh
```

### Updates
```bash
# Update existing deployment
eigenx app upgrade
```

### Monitoring
```bash
# Check app status
eigenx app info

# View real-time logs
eigenx app logs

# View specific log lines
eigenx app logs --tail 100
```

## Environment Variables Reference

### Required
```env
EIGENAI_API_KEY=sk-your-actual-key-here    # Get from eigenai.eigencloud.xyz
```

### Optional (with defaults)
```env
APP_PORT=3000                              # Application port
GAME_ROUNDS=3                              # Number of game rounds
AI_AGENT_COUNT=3                           # Number of AI players
WORD_DIFFICULTY=medium                     # easy|medium|hard
```

### Public (visible to users)
```env
NETWORK_PUBLIC=mainnet                     # Network identifier
GAME_VERSION_PUBLIC=1.0.0                  # Version display
```

## Troubleshooting

### Common Deployment Issues

#### "API key not set"
```bash
# Check .env file exists and has API key
cat .env | grep EIGENAI_API_KEY

# Ensure format is correct (starts with sk-)
# Get new key from: https://eigenai.eigencloud.xyz
```

#### "Docker not running"
```bash
# Start Docker Desktop or daemon
# macOS: Open Docker Desktop
# Linux: sudo systemctl start docker
```

#### "Not authenticated with EigenX"
```bash
# Login with existing key
eigenx auth login

# Or generate new key
eigenx auth generate --store
```

#### "Insufficient ETH balance"
```bash
# Check balance
eigenx auth whoami

# Get ETH for mainnet deployment
# Or switch to testnet: eigenx env set sepolia
```

### Game Issues

#### "AI agents not responding"
- Check EigenAI service status
- Verify API key is valid and has credits
- Use retry button in game interface

#### "Mobile layout issues"
- Check responsive CSS is loading
- Test 2x2 grid layout on different screen sizes
- Verify touch targets are appropriate size

#### "Error handling not working"
- Check retry/skip endpoints are accessible
- Verify error UI is displaying correctly
- Check console for JavaScript errors

## Security Reminders

⚠️ **Critical Security Practices**:

1. **Never commit .env file** - it's gitignored for security
2. **Rotate API keys regularly** - especially after any incident
3. **Monitor API usage** - watch for unexpected activity
4. **Use separate keys** - dev/staging/production environments
5. **Review deployment logs** - ensure no secrets are exposed

## Support

### Getting Help
1. **Check logs first**: `eigenx app logs`
2. **Review this guide**: Common issues covered above
3. **Security questions**: See `SECURITY.md`
4. **EigenX support**: [docs.eigencloud.xyz](https://docs.eigencloud.xyz)

### Resources
- **Main README**: `README.md` - Full project documentation
- **Security Guide**: `SECURITY.md` - Security best practices
- **Testing Guide**: `testing.md` - API testing instructions
- **EigenX Docs**: [docs.eigencloud.xyz](https://docs.eigencloud.xyz)
- **EigenAI Docs**: [eigenai.eigencloud.xyz](https://eigenai.eigencloud.xyz)

---

**Ready to deploy?** Run `./scripts/deploy.sh` and your groovy EigenImposter game will be live on EigenCompute! 🌈🕺✨