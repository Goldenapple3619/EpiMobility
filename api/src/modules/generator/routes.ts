import { Router, type Request, type Response } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireRole } from '../../middlewares/requireRole';
import { generatorRunSchema } from './schemas';
import { regenerateStudents } from './service';

/** POST /generator/run */
async function handleRun(req: Request, res: Response) {
  res.status(201).json(await regenerateStudents(generatorRunSchema.parse(req.body)));
}

export const generatorRouter = Router();
generatorRouter.use(authenticate, requireRole('ADMIN'));
generatorRouter.post('/run', handleRun);
