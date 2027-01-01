FROM oven/bun:1 AS build
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:1/build
WORKDIR /app
COPY package.json ./
RUN bun install
COPY . .
RUN bun run check && bun run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000
WORKDIR /app
COPY --from=build --chown=node:node /app/build ./build
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/scripts/bootstrap-db.mjs ./scripts/bootstrap-db.mjs
COPY --from=build --chown=node:node /app/supabase/migrations/20261212000100_library_app_postgres.sql ./supabase/migrations/20261212000100_library_app_postgres.sql
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "node scripts/bootstrap-db.mjs && node build/index.js"]
