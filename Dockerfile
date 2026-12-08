FROM node:20-bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# postinstall generates the Prisma client, so the schema comes first.
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && chown -R node:node /app
COPY --chown=node:node . .
USER node
EXPOSE 3000
CMD ["node_modules/.bin/tsx", "src/server.ts"]
