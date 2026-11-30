import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env';
import { logger } from './lib/logger';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { globalLimiter } from './middlewares/rateLimits';
import { apiRouter } from './routes';

/** Derrière un reverse proxy : lit la vraie IP du client dans X-Forwarded-For */
function configureProxy(app: Express): void {
  app.set('trust proxy', env.TRUST_PROXY);
}

/** En-têtes de sécurité, CORS et limite de débit */
function registerSecurity(app: Express): void {
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(','), credentials: true }));
  app.use(globalLimiter);
}

/** Lecture du JSON, des cookies, et logs des requêtes */
function registerParsers(app: Express): void {
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger }));
}

/** Routes de l'API puis gestion des erreurs */
function registerRoutes(app: Express): void {
  app.use('/api', apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);
}

/** Construit l'application Express (sans démarrer le serveur, pratique pour les tests) */
export function createApp(): Express {
  const app = express();
  configureProxy(app);
  registerSecurity(app);
  registerParsers(app);
  registerRoutes(app);
  return app;
}
