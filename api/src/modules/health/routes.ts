import { Router, type Request, type Response } from 'express';
import { prisma } from '../../lib/prisma';

/** GET /health : le serveur répond (utile pour la supervision) */
function handleLive(_req: Request, res: Response) {
  res.json({ status: 'ok' });
}

/** GET /health/ready : le serveur et la base de données répondent */
async function handleReady(_req: Request, res: Response) {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok', database: 'ok' });
}

export const healthRouter = Router();
healthRouter.get('/', handleLive);
healthRouter.get('/ready', handleReady);
