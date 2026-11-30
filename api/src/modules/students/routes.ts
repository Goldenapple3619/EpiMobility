import { Router, type Request, type Response } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireRole } from '../../middlewares/requireRole';
import { attributesBodySchema, idParamsSchema, studentQuerySchema } from './schemas';
import { getStudent, listStudents, updateStudentAttributes } from './service';

/** GET /students */
async function handleList(req: Request, res: Response) {
  res.json(await listStudents(studentQuerySchema.parse(req.query)));
}

/** GET /students/:id */
async function handleGet(req: Request, res: Response) {
  res.json(await getStudent(idParamsSchema.parse(req.params).id));
}

/** PATCH /students/:id/attributes */
async function handleUpdateAttributes(req: Request, res: Response) {
  const { id } = idParamsSchema.parse(req.params);
  res.json(await updateStudentAttributes(id, attributesBodySchema.parse(req.body)));
}

export const studentsRouter = Router();
studentsRouter.use(authenticate, requireRole('ADMIN'));
studentsRouter.get('/', handleList);
studentsRouter.get('/:id', handleGet);
studentsRouter.patch('/:id/attributes', handleUpdateAttributes);
