import { Router, type Request, type Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApiDocument } from './document';

const document = buildOpenApiDocument();

/** GET /docs/openapi.json : spécification brute */
function handleSpec(_req: Request, res: Response) {
  res.json(document);
}

/** /docs : interface Swagger UI */
export const docsRouter = Router();
docsRouter.get('/openapi.json', handleSpec);
docsRouter.use('/', swaggerUi.serve, swaggerUi.setup(document));
