# Build stage
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json package.json
COPY package-lock.json package-lock.json
COPY bun.lockb bun.lockb

# Install dependencies
RUN npm install

# Copy source code
COPY src ./src
COPY public ./public
COPY tsconfig.json .
COPY tsconfig.app.json .
COPY tsconfig.node.json .
COPY vite.config.ts .
COPY tailwind.config.ts .
COPY postcss.config.js .
COPY eslint.config.js .
COPY index.html .
COPY components.json .

# Build application
RUN npm run build

# Expose port
EXPOSE 8080

# Health check (use curl --fail to return non-zero on HTTP errors)
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -fsS http://localhost:8080/ || exit 1

# Run nginx
CMD ["nginx", "-g", "daemon off;"]
