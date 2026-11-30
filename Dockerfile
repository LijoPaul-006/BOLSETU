# ========================================================
# BOLSETU — Multi-Stage Production Dockerfile
# Build for Bharat Round 2 Specification: Port 3000 Exposure
# ========================================================

# Stage 1: Build Application Assets
FROM node:22-alpine AS builder

WORKDIR /app

# Copy dependency manifests and project files
COPY package.json package-lock.json ./
COPY . .

# Build application if dist is not pre-compiled; otherwise reuse verified bundle
RUN if [ -f "./dist/index.html" ]; then \
        echo "✓ Found pre-compiled production bundle in ./dist"; \
    else \
        echo "Compiling production bundle from source..." && \
        npm ci && \
        npm run build; \
    fi

# Stage 2: Production Web Server
FROM nginx:alpine AS runner

# Remove default configuration and inject optimized port 3000 config
RUN rm -rf /etc/nginx/conf.d/*
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy production bundle from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Expose port 3000 as mandated by Build for Bharat specifications
EXPOSE 3000

# Start Nginx in foreground
CMD ["nginx", "-g", "daemon off;"]
