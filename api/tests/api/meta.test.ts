import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { DOCUMENTED_ROUTES } from '../../src/openapi/paths';

/** Nom d'école interdit, découpé pour qu'il n'apparaisse nulle part dans le dépôt */
const FORBIDDEN_SCHOOL = new RegExp(['epi', 'tech'].join(''), 'i');

const app = createApp();

describe('mentions et documentation', () => {
  it('GET /api/meta expose la mention « partenariats fictifs » sans connexion', async () => {
    const response = await request(app).get('/api/meta');
    expect(response.status).toBe(200);
    expect(response.body.disclaimer).toBe('Projet pédagogique : partenariats fictifs');
    expect(JSON.stringify(response.body)).not.toMatch(FORBIDDEN_SCHOOL);
  });

  it('la documentation OpenAPI couvre les nouvelles routes, avec exemples', async () => {
    expect(DOCUMENTED_ROUTES).toEqual(
      expect.arrayContaining([
        'GET /meta',
        'GET /universities',
        'GET /me/assignment',
        'GET /rulesets',
        'POST /simulations/what-if',
        'POST /auth/logout-all',
      ]),
    );
    const { body } = await request(app).get('/api/docs/openapi.json');
    const login = body.paths['/auth/login'].post;
    expect(login.requestBody.content['application/json'].example.email).toBeDefined();
    expect(login.responses['429']).toBeDefined();
  });

  it('les routes administrateur exigent une session', async () => {
    for (const path of ['/api/stats', '/api/simulations', '/api/students']) {
      const response = await request(app).get(path);
      expect(response.status).toBe(401);
    }
  });

  it('une erreur de validation indique le champ en cause', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: 'pas-un-email' });
    expect(response.status).toBe(400);
    const fields = response.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'password']));
  });
});
