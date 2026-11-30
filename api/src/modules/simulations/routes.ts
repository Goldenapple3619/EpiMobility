import { Router, type Request, type Response } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireRole } from '../../middlewares/requireRole';
import {
  assignmentQuerySchema,
  compareQuerySchema,
  idParamsSchema,
  simulationRunSchema,
  whatIfBodySchema,
} from './schemas';
import {
  compareSimulations,
  getSimulation,
  listAssignments,
  listSimulations,
  publishSimulation,
  replaySimulation,
  runSimulation,
  runWhatIf,
} from './service';

/** POST /simulations */
async function handleRun(req: Request, res: Response) {
  const { rulesetId, algorithm } = simulationRunSchema.parse(req.body);
  res.status(201).json(await runSimulation(rulesetId, algorithm));
}

/** GET /simulations */
async function handleList(_req: Request, res: Response) {
  res.json(await listSimulations());
}

/** GET /simulations/compare?a=…&b=… */
async function handleCompare(req: Request, res: Response) {
  const { a, b } = compareQuerySchema.parse(req.query);
  res.json(await compareSimulations(a, b));
}

/** POST /simulations/what-if : deux configurations lancées et comparées côte à côte */
async function handleWhatIf(req: Request, res: Response) {
  const { a, b } = whatIfBodySchema.parse(req.body);
  res.status(201).json(await runWhatIf(a, b));
}

/** GET /simulations/:id */
async function handleGet(req: Request, res: Response) {
  res.json(await getSimulation(idParamsSchema.parse(req.params).id));
}

/** GET /simulations/:id/assignments */
async function handleAssignments(req: Request, res: Response) {
  const { id } = idParamsSchema.parse(req.params);
  res.json(await listAssignments(id, assignmentQuerySchema.parse(req.query)));
}

/** POST /simulations/:id/replay */
async function handleReplay(req: Request, res: Response) {
  res.status(201).json(await replaySimulation(idParamsSchema.parse(req.params).id));
}

/** POST /simulations/:id/publish */
async function handlePublish(req: Request, res: Response) {
  res.json(await publishSimulation(idParamsSchema.parse(req.params).id));
}

export const simulationsRouter = Router();
simulationsRouter.use(authenticate, requireRole('ADMIN'));
simulationsRouter.post('/', handleRun);
simulationsRouter.get('/', handleList);
simulationsRouter.get('/compare', handleCompare);
simulationsRouter.post('/what-if', handleWhatIf);
simulationsRouter.get('/:id', handleGet);
simulationsRouter.get('/:id/assignments', handleAssignments);
simulationsRouter.post('/:id/replay', handleReplay);
simulationsRouter.post('/:id/publish', handlePublish);
