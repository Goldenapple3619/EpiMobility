import { Router, type Request, type Response } from 'express';
import { getMeta } from './service';

/** GET /meta : mentions à afficher, accessibles sans connexion */
function handleMeta(_req: Request, res: Response) {
  res.json(getMeta());
}

export const metaRouter = Router();
metaRouter.get('/', handleMeta);
