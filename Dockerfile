# Multi-stage production Dockerfile for ElderCare (PostgreSQL mode)
# Build command: docker build --build-arg DEPLOY_TARGET=postgres -t eldercare .

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG DEPLOY_TARGET=postgres
ENV NEXT_TELEMETRY_DISABLED=1
RUN if [ "$DEPLOY_TARGET" = "postgres" ]; then cp prisma/schema.postgres.prisma prisma/schema.prisma; fi
RUN npx prisma generate
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV ENABLE_DEMO_AUTH=false
ENV FORCE_SECURE_COOKIES=true

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma

USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT:-3000}/api/health" || exit 1'

CMD ["sh", "-c", "if [ \"$AUTO_PUSH_SCHEMA\" = \"true\" ]; then npx prisma db push --skip-generate; fi && npm run start -- -p \"${PORT:-3000}\" -H 0.0.0.0"]
