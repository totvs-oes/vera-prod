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

# Production stage - serve with nginx
FROM nginx:alpine

# Copy nginx configuration
COPY <<'EOF' /etc/nginx/conf.d/default.conf
server {
    listen 8080;
    server_name _;
    
    port_in_redirect off;

    root /usr/share/nginx/html;
    index index.html index.htm;
    
    # Gzip compression
    gzip on;
    gzip_types text/plain text/css text/javascript application/javascript application/json;
    
    
    # Cache busting for index.html
    location = /index.html {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        add_header Pragma "no-cache";
        add_header Expires "0";
    }
    
    # Cache static assets with versioning (from Vite build)
    location ~* ^/assets/.*\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    # Proxy API requests to backend
    location /api/ {
        proxy_pass http://backend:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 60s;
        proxy_connect_timeout 60s;
    }
    
    # SPA routing - serve index.html for all non-file requests
    location / {
        try_files \$uri \$uri/ /index.html;
    }
    
    # Prevent direct access to certain files
    #location ~ /\. {
    #    deny all;
    #}
}
'EOF'

# Copy built application from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Ensure nginx user can read files and directories
RUN chown -R nginx:nginx /usr/share/nginx/html \
 && chmod -R a+rX /usr/share/nginx/html

# Create a dedicated non-root user and group for running nginx
ENV APP_USER=appuser
RUN addgroup -S $APP_USER \
 && adduser -S -G $APP_USER $APP_USER

# Try to set nginx to run workers as the new user (modify nginx.conf)
RUN if grep -q '^\s*user\s' /etc/nginx/nginx.conf 2>/dev/null; then \
            sed -i "s/^\s*user\s\+.*;/user $APP_USER;/" /etc/nginx/nginx.conf; \
        else \
            sed -i "1iuser $APP_USER;" /etc/nginx/nginx.conf; \
        fi

# Make sure the new user owns the served files
RUN chown -R $APP_USER:$APP_USER /usr/share/nginx/html

# Run nginx as the unprivileged user
USER $APP_USER

# Expose port
EXPOSE 8080

# Health check (use curl --fail to return non-zero on HTTP errors)
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -fsS http://localhost:8080/ || exit 1

# Run nginx
CMD ["nginx", "-g", "daemon off;"]
