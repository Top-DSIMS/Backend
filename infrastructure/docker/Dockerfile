# ─── Stage 1: builder ─────────────────────────────────────────────────────────
# Install ALL deps (runs postinstall scripts so Prisma engines are downloaded),
# compile TypeScript, then prune to production-only node_modules.
FROM node:20-alpine AS builder

RUN corepack enable && corepack prepare pnpm@8.15.5 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# Generate Prisma client before building
RUN pnpm prisma:generate

RUN pnpm build && echo "=== dist contents ===" && ls -la dist/

# Verify the build produced dist/src/main.js — fail loudly if not
RUN test -f dist/src/main.js || (echo "ERROR: dist/src/main.js not found — build failed" && exit 1)

# Compile seed + generated client to JS using tsconfig.seed.json.
# Output mirrors source tree: prisma/seed/main.ts → dist/prisma/seed/main.js
# Relative imports (../generated/client) resolve correctly at runtime.
RUN node_modules/.bin/tsc --project tsconfig.seed.json

# Prune devDependencies — keeps Prisma engines intact (they are prod deps)
RUN pnpm prune --prod --config.ignore-scripts=true

# ─── Stage 2: runner ──────────────────────────────────────────────────────────
# Minimal runtime image — no devDeps, no source files, no build tooling.
FROM node:20-alpine AS runner

RUN apk add --no-cache dumb-init

ENV NODE_ENV=production
ENV PORT=4000

WORKDIR /app

# Non-root user for security
RUN addgroup --system --gid 1001 nodejs \
 && adduser  --system --uid 1001 nestjs \
 && mkdir -p /app/logs /app/uploads \
 && chown -R nestjs:nodejs /app

# Copy pruned production node_modules from builder (includes Prisma engine binaries)
COPY --from=builder --chown=nestjs:nodejs /app/node_modules ./node_modules

# Copy compiled output from builder stage (includes dist/seed/)
COPY --from=builder --chown=nestjs:nodejs /app/dist         ./dist

# Copy Prisma schema + generated client (needed at runtime for migrations)
# prisma/generated is already inside ./prisma — no separate copy needed
COPY --from=builder --chown=nestjs:nodejs /app/prisma          ./prisma

# Prisma 7 requires prisma.config.ts for datasource URL — it ships its own TS loader
COPY --from=builder --chown=nestjs:nodejs /app/prisma.config.ts ./prisma.config.ts

COPY --chown=nestjs:nodejs package.json ./

USER nestjs

EXPOSE 4000

# dumb-init handles PID 1 signal forwarding correctly
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/src/main"]
