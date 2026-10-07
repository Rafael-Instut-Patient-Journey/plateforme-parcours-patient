#!/bin/sh
# Démarrage du conteneur app : migrations, seed si base vide, puis serveur.
set -e

echo "> Application des migrations Prisma"
npx prisma migrate deploy

if [ -f prisma/seed.ts ]; then
  echo "> Seed des données de démonstration (si la base est vide)"
  npx tsx prisma/seed.ts --if-empty
fi

echo "> Démarrage de Next.js sur le port ${PORT:-3000}"
exec npx next start
