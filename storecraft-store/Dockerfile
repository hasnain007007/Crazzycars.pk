# syntax=docker/dockerfile:1.7
# VPS / Coolify test image for storecraft-store (Next.js standalone)
# BuildKit cache mounts keep npm + Next.js caches between deploys (much faster rebuilds).

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Public env baked at build time when provided by Coolify/build args
ARG NEXT_PUBLIC_STORE_NAME=CrazzyCars.pk
ARG NEXT_PUBLIC_APP_NAME=CrazzyCars.pk
ARG NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_STORE_URL
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_ADMIN_URL
ENV NEXT_PUBLIC_STORE_NAME=$NEXT_PUBLIC_STORE_NAME \
    NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME \
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=$NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_STORE_URL=$NEXT_PUBLIC_STORE_URL \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_ADMIN_URL=$NEXT_PUBLIC_ADMIN_URL
# Some routes touch DB during `next build` page collection
ARG MONGODB_URI
ENV MONGODB_URI=$MONGODB_URI
# Own cache id so the admin build never shares this Next cache (see storecraft-admin/Dockerfile).
# Next 16 `next build` uses Turbopack; a poisoned font/CSS cache yields
# `@vercel/turbopack-next/internal/font/google/font` Module not found. Wipe the
# whole cache mount each build (npm cache mount still speeds installs).
RUN --mount=type=cache,id=crazzycars-store-next-cache,target=/app/.next/cache \
    --mount=type=cache,target=/root/.npm \
    rm -rf /app/.next/cache/* \
 && npm run build \
 && node -e "\
const fs=require('fs');const path=require('path');\
const dir='.next/static/chunks';\
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.css'));\
if(!files.length){console.error('BUILD GUARD: no CSS chunks');process.exit(1)}\
let found=false,total=0;\
for(const f of files){\
  const t=fs.readFileSync(path.join(dir,f),'utf8');\
  total+=t.length;\
  if(t.includes('.home-hero')) found=true;\
}\
console.log('BUILD GUARD: cssBytes='+total+' files='+files.length+' home-hero='+found);\
if(!found || total < 120000){\
  console.error('BUILD GUARD: globals/home-hero CSS missing or truncated — refusing image');\
  process.exit(1);\
}"

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV MEDIA_ROOT=/app/media
# Coolify HTTP checks call curl (not in bookworm-slim). Probe with Node fetch instead.
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 nextjs \
  && mkdir -p /app/media \
  && chown -R nextjs:nodejs /app/media
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod 755 /app/docker-entrypoint.sh \
  && chown nextjs:nodejs /app/docker-entrypoint.sh
COPY --chown=nextjs:nodejs healthcheck.js ./healthcheck.js
# Preview isolation guard (runs when PREVIEW_GUARD=1 — see docs/mobile-api/PREVIEW_DEPLOY.md)
COPY --chown=nextjs:nodejs scripts/previewMongoGuard.mjs ./previewMongoGuard.mjs
COPY --chown=nextjs:nodejs scripts/assert-preview-mongo.mjs ./assert-preview-mongo.mjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# After standalone copy — inject CSS-defer at <head> (see patch-html-css-defer.cjs).
COPY --chown=nextjs:nodejs patch-html-css-defer.cjs ./patch-html-css-defer.cjs
# Critical CSS + nav loader the patch injects (written by scripts/write-inline-boot.mjs in prebuild).
COPY --from=builder --chown=nextjs:nodejs /app/inline-boot.json ./inline-boot.json
USER nextjs
EXPOSE 3000
VOLUME ["/app/media"]
HEALTHCHECK --interval=30s --timeout=8s --start-period=60s --retries=5 \
  CMD node /app/healthcheck.js
ENTRYPOINT ["/bin/sh", "/app/docker-entrypoint.sh"]
CMD ["node", "server.js"]
