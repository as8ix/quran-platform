# Use official Node.js image
FROM node:22-slim AS base

# Install OpenSSL for Prisma
RUN apt-get update -y && apt-get install -y openssl

# 1. Install dependencies only when needed
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma/
RUN npm install

# 2. Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Environment variables must be present at build time for some Next.js features
ENV NEXT_TELEMETRY_DISABLED=1

# Generate Prisma Client
RUN npx prisma generate

ENV NODE_OPTIONS="--max-old-space-size=4096"
RUN npm run build

# 3. Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

# Install curl and wget for health checks (Cache burst: 1)
RUN apt-get update -y && apt-get install -y curl wget && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"

RUN groupadd --system --gid 1001 nodejs
RUN useradd --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Copy Serwist dependencies since Next.js standalone tracer might miss them from next.config.mjs
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@serwist ./node_modules/@serwist
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/serwist ./node_modules/serwist

# Copy entire node_modules to ensure WhatsApp dependencies are available
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json

# Create storage directory for whatsapp auth
RUN mkdir -p /app/storage/baileys_auth && chown -R nextjs:nodejs /app/storage

USER nextjs

EXPOSE 3000
EXPOSE 3001

ENV PORT=3000

CMD ["sh", "-c", "node scripts/whatsapp-server.mjs & node server.js"]
