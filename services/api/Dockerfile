FROM node:22.17.1-alpine AS build

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH

WORKDIR /workspace

RUN corepack enable && corepack prepare pnpm@10.13.1 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY packages/contracts/package.json packages/contracts/tsconfig.json packages/contracts/
COPY services/api/package.json services/api/tsconfig.json services/api/
RUN pnpm install --frozen-lockfile

COPY packages/contracts/src packages/contracts/src
COPY services/api/src services/api/src
RUN pnpm --filter @walkies/api... build \
  && pnpm --filter @walkies/api --prod deploy --legacy /app

FROM node:22.17.1-alpine AS runtime

ENV NODE_ENV=production
ENV PORT=3000

WORKDIR /app

RUN addgroup -S walkies && adduser -S -G walkies walkies

COPY --from=build --chown=walkies:walkies /app ./

USER walkies
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/v1/health" >/dev/null || exit 1

ENTRYPOINT ["node", "dist/main.js"]