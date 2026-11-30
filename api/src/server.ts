import type { Server } from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';

/** Arrêt propre : on termine les requêtes en cours puis on ferme la base */
function registerShutdown(server: Server): void {
  const shutdown = (signal: string) => {
    logger.info(`${signal} reçu, arrêt du serveur`);
    server.close(() => {
      void prisma.$disconnect().then(() => process.exit(0));
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

/** Démarre le serveur HTTP */
function start(): void {
  const server = createApp().listen(env.PORT, () => {
    logger.info(`API prête sur http://localhost:${env.PORT}/api (docs : /api/docs)`);
  });
  registerShutdown(server);
}

start();
