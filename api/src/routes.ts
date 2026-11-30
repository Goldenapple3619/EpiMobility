import { Router } from 'express';
import { authRouter } from './modules/auth/routes';
import { rulesetsRouter } from './modules/rulesets/routes';
import { criteriaRouter } from './modules/criteria/routes';
import { universitiesRouter } from './modules/universities/routes';
import { generatorRouter } from './modules/generator/routes';
import { healthRouter } from './modules/health/routes';
import { meRouter } from './modules/me/routes';
import { metaRouter } from './modules/meta/routes';
import { simulationsRouter } from './modules/simulations/routes';
import { statsRouter } from './modules/stats/routes';
import { studentsRouter } from './modules/students/routes';
import { docsRouter } from './openapi/docsRouter';

/** Toutes les routes de l'API, montées sous /api */
export const apiRouter = Router();
apiRouter.use('/health', healthRouter);
apiRouter.use('/docs', docsRouter);
apiRouter.use('/meta', metaRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/universities', universitiesRouter);
apiRouter.use('/me', meRouter);
apiRouter.use('/students', studentsRouter);
apiRouter.use('/generator', generatorRouter);
apiRouter.use('/criteria', criteriaRouter);
apiRouter.use('/rulesets', rulesetsRouter);
apiRouter.use('/simulations', simulationsRouter);
apiRouter.use('/stats', statsRouter);
