import { env } from './env';

/** Affiche l'URL de la base (utilisé par docker-entrypoint.sh pour le CLI Prisma) */
process.stdout.write(env.DATABASE_URL);
