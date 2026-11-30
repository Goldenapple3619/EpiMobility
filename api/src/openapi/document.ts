import { OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { registerAllRoutes } from './paths';

/** Méthodes d'authentification acceptées : cookie (web) et Bearer (mobile) */
function registerSecuritySchemes(registry: OpenAPIRegistry): void {
  registry.registerComponent('securitySchemes', 'cookieAuth', {
    type: 'apiKey',
    in: 'cookie',
    name: 'sid',
  });
  registry.registerComponent('securitySchemes', 'bearerAuth', { type: 'http', scheme: 'bearer' });
}

/** Génère le document OpenAPI complet */
export function buildOpenApiDocument() {
  const registry = new OpenAPIRegistry();
  registerSecuritySchemes(registry);
  registerAllRoutes(registry);
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: { title: 'API Mobilité internationale', version: '0.2.0' },
    servers: [{ url: '/api' }],
  });
}
