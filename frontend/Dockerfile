FROM node:22-alpine

WORKDIR /app

ENV CI=true \
    NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --prefer-offline --no-audit --fetch-retries=5 --fetch-retry-mintimeout=10000 --fetch-retry-maxtimeout=60000

COPY . .

EXPOSE 3000

CMD ["npx", "next", "dev", "--webpack", "-H", "0.0.0.0"]
