import { Router, type Request, type Response } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireRole } from '../../middlewares/requireRole';
import { rulesetBodySchema, idParamsSchema } from './schemas';
import { createRuleset, getRuleset, listRulesets } from './service';

/** GET /rulesets */
async function handleList(_req: Request, res: Response) {
  res.json(await listRulesets());
}

/** GET /rulesets/:id */
async function handleGet(req: Request, res: Response) {
  res.json(await getRuleset(idParamsSchema.parse(req.params).id));
}

/** POST /rulesets */
async function handleCreate(req: Request, res: Response) {
  res.status(201).json(await createRuleset(rulesetBodySchema.parse(req.body)));
}

export const rulesetsRouter = Router();
rulesetsRouter.use(authenticate, requireRole('ADMIN'));
rulesetsRouter.get('/', handleList);
rulesetsRouter.get('/:id', handleGet);
rulesetsRouter.post('/', handleCreate);
