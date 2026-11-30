import { Router, type Request, type Response } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireRole } from '../../middlewares/requireRole';
import { criterionCreateSchema, criterionUpdateSchema, keyParamsSchema } from './schemas';
import { createCriterion, deleteCriterion, listCriteria, updateCriterion } from './service';

/** GET /criteria */
async function handleList(_req: Request, res: Response) {
  res.json(await listCriteria());
}

/** POST /criteria */
async function handleCreate(req: Request, res: Response) {
  res.status(201).json(await createCriterion(criterionCreateSchema.parse(req.body)));
}

/** PATCH /criteria/:key */
async function handleUpdate(req: Request, res: Response) {
  const { key } = keyParamsSchema.parse(req.params);
  res.json(await updateCriterion(key, criterionUpdateSchema.parse(req.body)));
}

/** DELETE /criteria/:key */
async function handleDelete(req: Request, res: Response) {
  await deleteCriterion(keyParamsSchema.parse(req.params).key);
  res.status(204).end();
}

export const criteriaRouter = Router();
criteriaRouter.use(authenticate, requireRole('ADMIN'));
criteriaRouter.get('/', handleList);
criteriaRouter.post('/', handleCreate);
criteriaRouter.patch('/:key', handleUpdate);
criteriaRouter.delete('/:key', handleDelete);
