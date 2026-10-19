# ==========================================
# LocalBite API Gateway Production Dockerfile
# Multi-stage build with non-root security
# ==========================================

# Stage 1: Build Dependencies & Compile
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate

# Copy workspace configuration and lockfile
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY packages/ ./packages/
COPY services/api/ ./services/api/

# Install dependencies across required workspaces
RUN pnpm install --frozen-lockfile=false

# Generate Prisma Client
RUN cd services/api && npx prisma generate

# Build API application
RUN pnpm --filter @localbite/api build

# Prune dev dependencies for production runtime
RUN pnpm --filter @localbite/api --prod deploy pruned-api

# Stage 2: Minimal Production Runtime
FROM node:20-alpine AS runner

WORKDIR /app

RUN apk add --no-cache openssl dumb-init curl

ENV NODE_ENV=production
ENV PORT=4000

# Create dedicated non-root user and group
RUN addgroup --system --gid 1001 localbite && \
    adduser --system --uid 1001 -G localbite localbite

# Copy built application and pruned production node_modules
COPY --from=builder --chown=localbite:localbite /app/services/api/dist ./dist
COPY --from=builder --chown=localbite:localbite /app/services/api/prisma ./prisma
COPY --from=builder --chown=localbite:localbite /app/node_modules ./node_modules
COPY --from=builder --chown=localbite:localbite /app/packages ./packages
COPY --from=builder --chown=localbite:localbite /app/services/api/package.json ./package.json

USER localbite

EXPOSE 4000

# Liveness probe
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:4000/v1/health/live || exit 1

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "dist/main.js"]
