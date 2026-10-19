# ==========================================
# LocalBite Admin Operations Console Dockerfile
# Next.js 14 Standalone Output Production Image
# ==========================================

# Stage 1: Build Dependencies & Compile
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache libc6-compat
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY packages/ ./packages/
COPY apps/admin-web/ ./apps/admin-web/

RUN pnpm install --frozen-lockfile=false

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN pnpm --filter @localbite/admin-web build

# Stage 2: Minimal Standalone Runtime
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 localbite && \
    adduser --system --uid 1001 -G localbite localbite

COPY --from=builder --chown=localbite:localbite /app/apps/admin-web/.next/standalone ./
COPY --from=builder --chown=localbite:localbite /app/apps/admin-web/.next/static ./apps/admin-web/.next/static
COPY --from=builder --chown=localbite:localbite /app/apps/admin-web/public ./apps/admin-web/public

USER localbite

EXPOSE 3001

CMD ["node", "apps/admin-web/server.js"]
