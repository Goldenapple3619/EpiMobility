import { Router, type Request, type Response } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { getAuth, getStudentId } from '../../middlewares/currentUser';
import { requireRole } from '../../middlewares/requireRole';
import { deviceBodySchema, wishesBodySchema } from './schemas';
import { getAssignment, getWishes, registerDevice, replaceWishes } from './service';

/** GET /me/wishes */
async function handleGetWishes(req: Request, res: Response) {
  res.json(await getWishes(getStudentId(req)));
}

/** PUT /me/wishes */
async function handleReplaceWishes(req: Request, res: Response) {
  const { universityIds } = wishesBodySchema.parse(req.body);
  res.json(await replaceWishes(getStudentId(req), universityIds));
}

/** GET /me/assignment */
async function handleGetAssignment(req: Request, res: Response) {
  res.json(await getAssignment(getStudentId(req)));
}

/** POST /me/devices */
async function handleRegisterDevice(req: Request, res: Response) {
  res.status(201).json(await registerDevice(getAuth(req).userId, deviceBodySchema.parse(req.body)));
}

export const meRouter = Router();
meRouter.use(authenticate, requireRole('STUDENT'));
meRouter.get('/wishes', handleGetWishes);
meRouter.put('/wishes', handleReplaceWishes);
meRouter.get('/assignment', handleGetAssignment);
meRouter.post('/devices', handleRegisterDevice);
