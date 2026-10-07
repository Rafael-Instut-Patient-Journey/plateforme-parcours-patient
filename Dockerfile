# Image unique pour la démo : build Next.js + outils Prisma (migrations, seed).
FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Valeurs factices, uniquement pour la génération du client et le build.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    AUTH_SECRET="build-only-secret" \
    NEXT_TELEMETRY_DISABLED=1

# Le postinstall lance `prisma generate` : le schéma doit être présent avant l'installation.
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# `npm install` plutôt que `npm ci` : le lockfile généré sous Windows omet
# certaines dépendances optionnelles propres à Linux.
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

EXPOSE 3000

CMD ["sh", "docker/entrypoint.sh"]
