FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NUXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

# Dependencies first: `postinstall` runs `nuxt prepare`, which reads the config and the locales
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml nuxt.config.ts ./
COPY app/app.config.ts ./app/app.config.ts
COPY i18n/locales ./i18n/locales
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm build

FROM node:24-bookworm-slim AS app
ENV NODE_ENV=production
ENV NUXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build /app/.output ./.output
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]

# The LangGraph agent shares the app's SQLite file through the same volume
FROM deps AS agent
ENV NODE_ENV=production
WORKDIR /app
COPY agent ./agent
COPY server/utils ./server/utils
COPY server/lib ./server/lib
COPY shared ./shared
COPY langgraph.json ./
EXPOSE 2125
CMD ["pnpm", "agent:dev:host"]
