import type { OpenAPIRegistry, ResponseConfig } from '@asteasolutions/zod-to-openapi';
import type { ZodObject, ZodType } from 'zod';
import { z } from 'zod';
import { loginBodySchema } from '../modules/auth/schemas';
import { rulesetBodySchema } from '../modules/rulesets/schemas';
import { criterionCreateSchema, criterionUpdateSchema } from '../modules/criteria/schemas';
import { universityBodySchema, universityQuerySchema } from '../modules/universities/schemas';
import { generatorRunSchema } from '../modules/generator/schemas';
import { deviceBodySchema, wishesBodySchema } from '../modules/me/schemas';
import {
  assignmentQuerySchema,
  compareQuerySchema,
  simulationRunSchema,
  whatIfBodySchema,
} from '../modules/simulations/schemas';
import { attributesBodySchema, studentQuerySchema } from '../modules/students/schemas';
import { EXAMPLES } from './examples';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Access = 'public' | 'student' | 'admin' | 'any';

interface RouteDoc {
  method: Method;
  path: string;
  tag: string;
  summary: string;
  access: Access;
  body?: ZodType;
  bodyExample?: unknown;
  query?: ZodObject;
  /** Statut de succès (200 par défaut) */
  status?: 200 | 201 | 204;
  responseExample?: unknown;
  description?: string;
}

const idParams = z.object({ id: z.uuid() });
const keyParams = z.object({ key: z.string() });

/** Toutes les routes documentées. Une entrée par route : à mettre à jour avec le code. */
const ROUTES: RouteDoc[] = [
  // Santé et mentions
  { method: 'get', path: '/health', tag: 'Santé', summary: 'Le serveur répond', access: 'public' },
  {
    method: 'get',
    path: '/health/ready',
    tag: 'Santé',
    summary: 'Serveur et base OK',
    access: 'public',
  },
  {
    method: 'get',
    path: '/meta',
    tag: 'Mentions',
    summary: 'Mentions à afficher (« Projet pédagogique : partenariats fictifs »)',
    access: 'public',
    responseExample: EXAMPLES.meta,
  },
  // Authentification
  {
    method: 'post',
    path: '/auth/login',
    tag: 'Auth',
    summary: 'Connexion',
    description:
      'Web : cookie HttpOnly `sid`. Mobile (`client: "mobile"`) : token Bearer dans la réponse. 10 essais / 15 min / IP.',
    access: 'public',
    body: loginBodySchema,
    bodyExample: EXAMPLES.loginBody,
    responseExample: EXAMPLES.loginResponse,
  },
  {
    method: 'post',
    path: '/auth/logout',
    tag: 'Auth',
    summary: 'Déconnexion (session courante)',
    access: 'any',
    status: 204,
  },
  {
    method: 'post',
    path: '/auth/logout-all',
    tag: 'Auth',
    summary: 'Révoquer toutes mes sessions',
    access: 'any',
    status: 204,
  },
  {
    method: 'get',
    path: '/auth/me',
    tag: 'Auth',
    summary: 'Utilisateur connecté',
    access: 'any',
    responseExample: EXAMPLES.loginResponse.user,
  },
  // Universités
  {
    method: 'get',
    path: '/universities',
    tag: 'Universities',
    summary: 'Liste filtrée (carte et vue liste)',
    access: 'any',
    query: universityQuerySchema,
    responseExample: EXAMPLES.universityList,
  },
  {
    method: 'get',
    path: '/universities/catalog',
    tag: 'Universities',
    summary: 'Catalogue complet, photos comprises (hors connexion)',
    description:
      'Réponse avec en-tête ETag : renvoyer If-None-Match pour obtenir 304 si rien n’a changé.',
    access: 'any',
  },
  {
    method: 'get',
    path: '/universities/{id}',
    tag: 'Universities',
    summary: 'Fiche université',
    access: 'any',
    responseExample: EXAMPLES.universityBody,
  },
  {
    method: 'post',
    path: '/universities',
    tag: 'Universities',
    summary: 'Créer',
    access: 'admin',
    body: universityBodySchema,
    bodyExample: EXAMPLES.universityBody,
    status: 201,
  },
  {
    method: 'put',
    path: '/universities/{id}',
    tag: 'Universities',
    summary: 'Remplacer',
    access: 'admin',
    body: universityBodySchema,
    bodyExample: EXAMPLES.universityBody,
  },
  {
    method: 'delete',
    path: '/universities/{id}',
    tag: 'Universities',
    summary: 'Supprimer',
    access: 'admin',
    status: 204,
  },
  // Espace étudiant
  {
    method: 'get',
    path: '/me/wishes',
    tag: 'Espace étudiant',
    summary: 'Mes vœux',
    access: 'student',
  },
  {
    method: 'put',
    path: '/me/wishes',
    tag: 'Espace étudiant',
    summary: 'Remplacer mes 5 vœux (ordre = rang)',
    description: 'Refusé (409 WISHES_LOCKED) une fois les résultats publiés.',
    access: 'student',
    body: wishesBodySchema,
    bodyExample: EXAMPLES.wishesBody,
  },
  {
    method: 'get',
    path: '/me/assignment',
    tag: 'Espace étudiant',
    summary: 'Mon résultat expliqué',
    description:
      'Pour chaque vœu mieux classé que celui obtenu : raison du refus (FULL, FILLED_EARLIER, BELOW_UNIVERSITY_THRESHOLD).',
    access: 'student',
    responseExample: EXAMPLES.assignment,
  },
  {
    method: 'post',
    path: '/me/devices',
    tag: 'Espace étudiant',
    summary: 'Enregistrer un appareil (push)',
    access: 'student',
    body: deviceBodySchema,
    bodyExample: EXAMPLES.deviceBody,
    status: 201,
  },
  // Administration
  {
    method: 'get',
    path: '/students',
    tag: 'Étudiants',
    summary: 'Liste',
    access: 'admin',
    query: studentQuerySchema,
  },
  { method: 'get', path: '/students/{id}', tag: 'Étudiants', summary: 'Détail', access: 'admin' },
  {
    method: 'patch',
    path: '/students/{id}/attributes',
    tag: 'Étudiants',
    summary: 'Valeurs des critères ajoutés',
    access: 'admin',
    body: attributesBodySchema,
    bodyExample: EXAMPLES.attributesBody,
  },
  {
    method: 'post',
    path: '/generator/run',
    tag: 'Générateur',
    summary: 'Regénérer la cohorte (même seed = mêmes étudiants)',
    access: 'admin',
    body: generatorRunSchema,
    bodyExample: EXAMPLES.generatorBody,
    status: 201,
  },
  { method: 'get', path: '/criteria', tag: 'Critères', summary: 'Liste', access: 'admin' },
  {
    method: 'post',
    path: '/criteria',
    tag: 'Critères',
    summary: 'Ajouter un critère (sans code)',
    access: 'admin',
    body: criterionCreateSchema,
    bodyExample: EXAMPLES.criterionBody,
    status: 201,
  },
  {
    method: 'patch',
    path: '/criteria/{key}',
    tag: 'Critères',
    summary: 'Modifier',
    access: 'admin',
    body: criterionUpdateSchema,
    bodyExample: EXAMPLES.criterionUpdate,
  },
  {
    method: 'delete',
    path: '/criteria/{key}',
    tag: 'Critères',
    summary: 'Supprimer',
    access: 'admin',
    status: 204,
  },
  {
    method: 'get',
    path: '/rulesets',
    tag: 'Rulesets',
    summary: 'Versions',
    access: 'admin',
  },
  {
    method: 'get',
    path: '/rulesets/{id}',
    tag: 'Rulesets',
    summary: 'Détail',
    access: 'admin',
  },
  {
    method: 'post',
    path: '/rulesets',
    tag: 'Rulesets',
    summary: 'Nouvelle version (une version n’est jamais modifiée)',
    access: 'admin',
    body: rulesetBodySchema,
    bodyExample: EXAMPLES.rulesetBody,
    status: 201,
  },
  {
    method: 'post',
    path: '/simulations',
    tag: 'Simulations',
    summary: 'Lancer',
    access: 'admin',
    body: simulationRunSchema,
    bodyExample: EXAMPLES.simulationBody,
    status: 201,
    responseExample: EXAMPLES.simulation,
  },
  { method: 'get', path: '/simulations', tag: 'Simulations', summary: 'Liste', access: 'admin' },
  {
    method: 'get',
    path: '/simulations/compare',
    tag: 'Simulations',
    summary: 'Comparer deux simulations existantes',
    access: 'admin',
    query: compareQuerySchema,
    responseExample: EXAMPLES.compare,
  },
  {
    method: 'post',
    path: '/simulations/what-if',
    tag: 'Simulations',
    summary: 'Mode « et si » : deux jeux de règles lancés et comparées côte à côte',
    access: 'admin',
    body: whatIfBodySchema,
    bodyExample: EXAMPLES.whatIfBody,
    status: 201,
    responseExample: EXAMPLES.compare,
  },
  {
    method: 'get',
    path: '/simulations/{id}',
    tag: 'Simulations',
    summary: 'Métriques',
    access: 'admin',
    responseExample: EXAMPLES.simulation,
  },
  {
    method: 'get',
    path: '/simulations/{id}/assignments',
    tag: 'Simulations',
    summary: 'Résultats',
    access: 'admin',
    query: assignmentQuerySchema,
  },
  {
    method: 'post',
    path: '/simulations/{id}/replay',
    tag: 'Simulations',
    summary: 'Rejouer à l’identique',
    access: 'admin',
    status: 201,
    responseExample: EXAMPLES.replay,
  },
  {
    method: 'post',
    path: '/simulations/{id}/publish',
    tag: 'Simulations',
    summary: 'Publier et notifier (push)',
    access: 'admin',
  },
  {
    method: 'get',
    path: '/stats',
    tag: 'Statistiques',
    summary: 'Tableau de bord',
    access: 'admin',
  },
];

const ACCESS_LABELS: Record<Access, string> = {
  public: 'Accès public.',
  any: 'Utilisateur connecté (cookie `sid` ou `Authorization: Bearer`).',
  student: 'Étudiant uniquement.',
  admin: 'Administrateur uniquement.',
};

/** Schéma des paramètres de chemin ({id} ou {key}) */
function pathParams(path: string): ZodObject | undefined {
  if (path.includes('{id}')) {
    return idParams;
  }
  return path.includes('{key}') ? keyParams : undefined;
}

/** Corps de requête au format OpenAPI */
function requestBody(route: RouteDoc) {
  if (!route.body) {
    return undefined;
  }
  return { content: { 'application/json': { schema: route.body, example: route.bodyExample } } };
}

/** Réponse d'erreur au format standard */
function errorResponse(description: string, example: unknown): ResponseConfig {
  return { description, content: { 'application/json': { schema: {}, example } } };
}

/** Réponses possibles d'une route selon son accès */
function responses(route: RouteDoc): Record<number, ResponseConfig> {
  const success: ResponseConfig =
    route.status === 204
      ? { description: 'Succès, sans contenu' }
      : {
          description: 'Succès',
          content: route.responseExample
            ? { 'application/json': { schema: {}, example: route.responseExample } }
            : undefined,
        };
  const result: Record<number, ResponseConfig> = {
    [route.status ?? 200]: success,
    400: errorResponse(
      'Données invalides : `details` indique chaque champ en cause',
      EXAMPLES.validationError,
    ),
    429: errorResponse('Trop de requêtes', EXAMPLES.tooManyRequests),
  };
  if (route.access !== 'public') {
    result[401] = errorResponse('Session absente ou expirée', EXAMPLES.unauthorized);
  }
  if (route.access === 'admin' || route.access === 'student') {
    result[403] = errorResponse('Rôle insuffisant', EXAMPLES.forbidden);
  }
  if (route.path.includes('{')) {
    result[404] = errorResponse('Ressource introuvable', EXAMPLES.notFound);
  }
  return result;
}

/** Déclare une route dans le registre OpenAPI */
function registerRoute(registry: OpenAPIRegistry, route: RouteDoc): void {
  const access = ACCESS_LABELS[route.access];
  registry.registerPath({
    method: route.method,
    path: route.path,
    tags: [route.tag],
    summary: route.summary,
    description: route.description ? `${access}\n\n${route.description}` : access,
    security: route.access === 'public' ? [] : [{ cookieAuth: [] }, { bearerAuth: [] }],
    request: { params: pathParams(route.path), query: route.query, body: requestBody(route) },
    responses: responses(route),
  });
}

/** Déclare toutes les routes */
export function registerAllRoutes(registry: OpenAPIRegistry): void {
  ROUTES.forEach((route) => registerRoute(registry, route));
}

/** Routes documentées (pour vérifier en test que la documentation suit le code) */
export const DOCUMENTED_ROUTES = ROUTES.map(
  (route) => `${route.method.toUpperCase()} ${route.path}`,
);
