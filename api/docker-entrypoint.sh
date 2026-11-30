#!/bin/sh
# Démarrage du conteneur : migrations, données de démo, puis serveur.
set -e

# DATABASE_URL peut être construite à partir de POSTGRES_* (voir src/config/env.ts)
DATABASE_URL="$(node dist/src/config/printDatabaseUrl.js)"
export DATABASE_URL

echo "Application des migrations..."
./node_modules/.bin/prisma migrate deploy

if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "Chargement des données de démo (ignoré si déjà présentes)..."
  node dist/prisma/seed.js
fi

exec node dist/src/server.js
