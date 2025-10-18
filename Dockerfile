# Use Node.js 18 LTS with linux/amd64 platform for TEE compatibility
FROM --platform=linux/amd64 node:18-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY dist/ ./dist/
COPY public/ ./public/

# Create non-root user but run as root (required for TEE)
RUN addgroup -g 1001 -S nodejs
RUN adduser -S eigenimposter -u 1001

# Set ownership
RUN chown -R root:root /app

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (res) => { process.exit(res.statusCode === 200 ? 0 : 1) })"

# Run as root user (required for EigenX TEE)
USER root

# Start the application
CMD ["node", "dist/index.js"]