import { Router, type Request, type Response } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireRole } from '../../middlewares/requireRole';
import { universityBodySchema, universityQuerySchema, idParamsSchema } from './schemas';
import {
  createUniversity,
  deleteUniversity,
  getCatalog,
  getUniversity,
  listUniversities,
  updateUniversity,
} from './service';

/** GET /universities */
async function handleList(req: Request, res: Response) {
  res.json(await listUniversities(universityQuerySchema.parse(req.query)));
}

/**
 * GET /universities/catalog
 * Express ajoute un ETag : si le mobile renvoie If-None-Match et que rien n'a changé, réponse 304.
 */
async function handleCatalog(_req: Request, res: Response) {
  res.json(await getCatalog());
}

/** GET /universities/:id */
async function handleGet(req: Request, res: Response) {
  res.json(await getUniversity(idParamsSchema.parse(req.params).id));
}

/** POST /universities */
async function handleCreate(req: Request, res: Response) {
  res.status(201).json(await createUniversity(universityBodySchema.parse(req.body)));
}

/** PUT /universities/:id */
async function handleUpdate(req: Request, res: Response) {
  const { id } = idParamsSchema.parse(req.params);
  res.json(await updateUniversity(id, universityBodySchema.parse(req.body)));
}

/** DELETE /universities/:id */
async function handleDelete(req: Request, res: Response) {
  await deleteUniversity(idParamsSchema.parse(req.params).id);
  res.status(204).end();
}

export const universitiesRouter = Router();
universitiesRouter.use(authenticate);
universitiesRouter.get('/', handleList);
universitiesRouter.get('/catalog', handleCatalog);
universitiesRouter.get('/:id', handleGet);
universitiesRouter.post('/', requireRole('ADMIN'), handleCreate);
universitiesRouter.put('/:id', requireRole('ADMIN'), handleUpdate);
universitiesRouter.delete('/:id', requireRole('ADMIN'), handleDelete);
