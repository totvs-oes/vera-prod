 # Build stage
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json package.json
COPY package-lock.json package-lock.json

# Install dependencies
RUN npm install

# Copy source code
COPY src ./src
COPY tsconfig.json .

# Build application
RUN npm run build

# Production stage
FROM node:22-alpine

WORKDIR /app

# Copy package files
COPY package.json package.json
COPY package-lock.json package-lock.json

# Install only production dependencies
RUN npm ci --only=production

# Ensure curl is available for the healthcheck
RUN apk add --no-cache curl

# Copy built application from builder
COPY --from=builder /app/dist ./dist

# Expose port
EXPOSE 3001

# Health check that logs to /tmp/health.log so results are inspectable
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD sh -c "status=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3001/api/health) && \
    if [ \"$status\" -eq 200 ]; then echo \"$(date -u +%Y-%m-%dT%H:%M:%SZ) OK\" >> /tmp/health.log && exit 0; \
    else echo \"$(date -u +%Y-%m-%dT%H:%M:%SZ) FAIL code=$status\" >> /tmp/health.log && exit 1; fi"

# Run application
CMD ["node", "dist/index.js"]
