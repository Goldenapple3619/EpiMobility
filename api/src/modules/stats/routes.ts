import { Router, type Request, type Response } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireRole } from '../../middlewares/requireRole';
import { getStats } from './service';

/** GET /stats */
async function handleStats(_req: Request, res: Response) {
  res.json(await getStats());
}

export const statsRouter = Router();
statsRouter.use(authenticate, requireRole('ADMIN'));
statsRouter.get('/', handleStats);
