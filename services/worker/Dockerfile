# ==========================================
# LocalBite Background Worker Dockerfile
# Consumes BullMQ queues & outbox events
# ==========================================

# Stage 1: Build Dependencies & Compile
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY packages/ ./packages/
COPY services/worker/ ./services/worker/

RUN pnpm install --frozen-lockfile=false

RUN pnpm --filter @localbite/worker build

# Stage 2: Minimal Production Runtime
FROM node:20-alpine AS runner

WORKDIR /app

RUN apk add --no-cache openssl dumb-init

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 localbite && \
    adduser --system --uid 1001 -G localbite localbite

COPY --from=builder --chown=localbite:localbite /app/services/worker/dist ./dist
COPY --from=builder --chown=localbite:localbite /app/node_modules ./node_modules
COPY --from=builder --chown=localbite:localbite /app/packages ./packages
COPY --from=builder --chown=localbite:localbite /app/services/worker/package.json ./package.json

USER localbite

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "dist/index.js"]
