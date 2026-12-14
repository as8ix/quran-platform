# syntax=docker/dockerfile:1

# Use official Node.js image
FROM node:22-slim AS base

# Install OpenSSL and CA certificates for Prisma
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    rm -f /etc/apt/apt.conf.d/docker-clean && \
    apt-get update -y && \
    apt-get install -y --no-install-recommends openssl ca-certificates

# 1. Install dependencies (cached unless package*.json changes)
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

# 1b. Isolated runtime dependencies for standalone WhatsApp server
FROM base AS wa-deps
WORKDIR /wa
RUN --mount=type=cache,target=/root/.npm \
    npm install --no-save --no-audit --no-fund @whiskeysockets/baileys@7.0.0-rc14 pino@10.3.1

# 2. Rebuild the source code with persistent Next.js build cache
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=4096"

RUN --mount=type=cache,target=/app/.next/cache \
    npm run build

# 3. Lean production runner image
FROM base AS runner
WORKDIR /app

# Install curl and wget for health checks
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    rm -f /etc/apt/apt.conf.d/docker-clean && \
    apt-get update -y && \
    apt-get install -y --no-install-recommends curl wget

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"

RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Next.js standalone bundle & static assets
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Ensure Prisma engine/client & Serwist runtime modules are present
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@serwist ./node_modules/@serwist
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/serwist ./node_modules/serwist

# Standalone WhatsApp server & its minimal node_modules
COPY --from=builder --chown=nextjs:nodejs /app/scripts/whatsapp-server.mjs ./scripts/whatsapp-server.mjs
COPY --from=wa-deps --chown=nextjs:nodejs /wa/node_modules ./scripts/node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json

# Create storage directory for whatsapp auth
RUN mkdir -p /app/storage/baileys_auth && chown -R nextjs:nodejs /app/storage

USER nextjs

EXPOSE 3000
EXPOSE 3001

ENV PORT=3000

CMD ["sh", "-c", "node scripts/whatsapp-server.mjs & WA_PID=$!; node server.js & NEXT_PID=$!; trap 'kill -TERM $WA_PID $NEXT_PID 2>/dev/null; wait' TERM INT; wait $NEXT_PID"]
