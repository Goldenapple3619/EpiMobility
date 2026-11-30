# API : plateforme de mobilité internationale

Back-end commun à la plateforme web et à l'application mobile : un vœu saisi sur l'une apparaît sur
l'autre. Stack : Node.js 22, Express 5, TypeScript, PostgreSQL, Prisma ([pourquoi](docs/adr/)).

> **Projet pédagogique : partenariats fictifs.** Universités réelles, partenariats fictifs, école
> fictive. Tous les étudiants sont générés. Mention disponible pour l'affichage : `GET /api/meta`.

## Démarrer en 5 minutes

Prérequis : Node.js 22+, et Docker **ou** un PostgreSQL 15+ local.

```bash
cd api
npm ci
cp .env.example .env

# Base de données (si vous n'avez pas déjà PostgreSQL) :
docker run -d --name mobilite-db -p 5432:5432 \
  -e POSTGRES_USER=mobilite -e POSTGRES_PASSWORD=mobilite -e POSTGRES_DB=mobilite postgres:15

npm run db:deploy   # crée les tables (migrations versionnées)
npm run db:seed     # données de démo : 100 universités, 1000 étudiants, jeu de règles v1
npm run dev         # http://localhost:3000/api
```

- Documentation interactive : http://localhost:3000/api/docs (Swagger, avec exemples)
- Comptes de démo : `admin@ecole.test`, et `etudiant0001@ecole.test` à `etudiant1000@ecole.test` ;
  mots de passe : `DEMO_ADMIN_PASSWORD` et `DEMO_STUDENT_PASSWORD` du `.env`
- Vérifier que tout va bien : `npm run check` (types, lint, format, 58 tests)

Le seed peut être relancé sans créer de doublons. Pour tout effacer et recommencer :
`npm run db:reset`.

### Avec Docker

L'image ([Dockerfile](Dockerfile)) applique les migrations, charge les données de démo si la base est
vide, puis démarre le serveur ; un `HEALTHCHECK` interroge `/api/health/ready`.

| Variable                                                                                                      | Rôle                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL` **ou** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DB_HOST`, `DB_PORT`, `DB_SSLMODE` | Connexion à la base                                                                                                      |
| `PORT`                                                                                                        | Port d'écoute (3000 par défaut)                                                                                          |
| `TRUST_PROXY`                                                                                                 | Nombre de reverse proxies devant l'API                                                                                   |
| `CORS_ORIGINS`                                                                                                | Origines web autorisées                                                                                                  |
| `DEMO_ADMIN_PASSWORD`, `DEMO_STUDENT_PASSWORD`                                                                | Mots de passe de démo ; s'ils sont absents, ils sont générés et affichés **une fois** dans les logs du premier démarrage |
| `SEED_ON_START`                                                                                               | `false` pour ne pas charger les données de démo                                                                          |

Toutes les variables sont décrites dans [.env.example](.env.example). Aucun secret n'est versionné.

## Commandes

| Commande                                                   | Rôle                                                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `npm run dev`                                              | Serveur avec rechargement automatique, logs lisibles                                 |
| `npm test`                                                 | Tous les tests (une commande)                                                        |
| `npx vitest run tests/engine/score.test.ts`                | Un seul fichier de tests                                                             |
| `npm run check`                                            | Types + lint + format + tests (ce que lance la CI)                                   |
| `npm run lint:fix` / `npm run format`                      | Corriger le lint / formater                                                          |
| `npm run bench`                                            | Comparatif chiffré des algorithmes sur 1000 étudiants (`-- --md` : tableau Markdown) |
| `npm run db:deploy` / `db:seed` / `db:reset` / `db:studio` | Base de données                                                                      |
| `npm run db:migrate`                                       | Créer une migration après modification de `prisma/schema.prisma`                     |
| `npm run data:build`                                       | Recollecter les données des destinations (réseau requis)                             |
| `npm run build` / `start`                                  | Compiler / lancer la version compilée                                                |

## Où se trouve quoi

```
src/
  server.ts            démarrage et arrêt propre
  app.ts               Express : sécurité, parsers, logs, routes, erreurs
  routes.ts            montage des modules sous /api
  config/env.ts        variables d'environnement validées au démarrage
  lib/                 hash, tokens, push, logs, pagination...
  middlewares/         authentification, rôles, rate limiting, erreurs
  engine/              moteur d'affectation (TypeScript pur)
  generator/           générateur d'étudiants reproductible (TypeScript pur)
  modules/<nom>/       schemas.ts (zod) · service.ts (logique + base) · routes.ts (HTTP)
  openapi/             documentation OpenAPI générée depuis les schémas zod
prisma/                schéma, migrations, seed, données des universities
scripts/               benchmark, collecte des données
tests/                 tests unitaires, données, API
docs/                  documentation technique
ci/                    workflow GitHub Actions (à copier dans .github/workflows/)
```

Règle : une fonction = une chose. Un handler ne contient pas de logique, un service ne connaît pas
Express, le moteur ne connaît ni Express ni la base.

## Documentation technique

| Document                                     | Contenu                                                                      |
| -------------------------------------------- | ---------------------------------------------------------------------------- |
| [docs/architecture.md](docs/architecture.md) | Architecture, couches, modules, sécurité (OWASP), conteneur                  |
| [docs/adr/](docs/adr/)                       | Journal des décisions : stack, base, sessions, moteur, versionnement...      |
| [docs/data-model.md](docs/data-model.md)     | Modèle de données et dictionnaire des champs                                 |
| [docs/rules-config.md](docs/rules-config.md) | Format de configuration des règles, exemple commenté, ajout de critère       |
| [docs/algorithms.md](docs/algorithms.md)     | Gale-Shapley et Boston : principe, complexité, protocole, résultats          |
| [docs/data.md](docs/data.md)                 | Collecte des données, sources, licences des photos, paramètres du générateur |
| `/api/docs`                                  | Référence des endpoints (OpenAPI 3.1), avec exemples                         |

## Fonctionnalités exposées

- **Espace étudiant (web et mobile)** : catalogue et fiches (`/universities`, `/universities/{id}`),
  filtres carte et liste (`continent`, `country`, `language`, `field`, `maxEnglish`,
  `maxMonthlyCost`, `search`), coordonnées GPS, 5 vœux ordonnés (`PUT /me/wishes`), résultat expliqué
  (`GET /me/assignment`).
- **Mobile** : catalogue complet hors connexion (`GET /universities/catalog`, ETag → 304),
  enregistrement d'appareil (`POST /me/devices`), push Expo à la publication des résultats.
- **Administration** : critères (`/criteria`), configurations versionnées (`/rulesets`),
  simulations (`/simulations`), mode « et si » (`POST /simulations/what-if`), rejeu à l'identique,
  publication, statistiques (`/stats`), étudiants, regénération de la cohorte (`/generator/run`).

## Erreurs

Toutes les erreurs ont la même forme, et les erreurs de formulaire indiquent le champ en cause :

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Données invalides",
    "details": [{ "field": "universityIds.2", "message": "University introuvable" }]
  }
}
```

En développement, les logs sont lisibles (pino-pretty) ; une erreur 500 y affiche la trace complète.

## Qualité

- ESLint + Prettier ; tests Vitest : moteur de règles, algorithmes et stabilité, reproductibilité du
  générateur, cohérence et licences des données, sécurité des logs, API.
- CI : [ci/api-ci.yml](ci/api-ci.yml) lance format, lint, types, tests, migrations + seed sur une base
  vierge, build et `npm audit` à chaque pull request. **À activer** : copier le fichier vers
  `.github/workflows/api-ci.yml` à la racine du dépôt, puis rendre le job « api » obligatoire dans la
  protection de branche (un échec bloque alors le merge).
- Dépendances verrouillées (`package-lock.json`, installation avec `npm ci`).

## Déclaration de l'usage de l'IA

Outil utilisé : **Claude (Anthropic), via Claude Code**, en assistant de développement.

| Usage                                                                                                                                                                                                 | Vérification                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Audit de l'API par rapport au cahier des charges                                                                                                                                                      | À relire par l'équipe                                                                                                              |
| Code : sécurité (masquage des logs, login à temps constant, révocation des sessions), `/meta`, mode « et si », statistiques, Dockerfile, CI, OpenAPI avec exemples, vœux réalistes dans le générateur | Revue de code, 58 tests automatisés, parcours complet contre une vraie base PostgreSQL                                             |
| Script de collecte des données (`scripts/build-universities.ts`)                                                                                                                                      | Testé ; les données réelles viennent de Wikipédia, Wikimedia Commons et de la Banque mondiale, pas de l'IA                         |
| Liste des 100 universités, textes de présentation et de vie locale                                                                                                                                    | Chaque fiche rattachée à ses sources (site officiel, Wikipédia) ; **relecture humaine à faire**, voir [docs/data.md](docs/data.md) |
| Documentation (`docs/`)                                                                                                                                                                               | Chiffres issus du benchmark et des données réelles ; à relire par l'équipe                                                         |

L'équipe reste responsable de tout le contenu livré. Compléter ce tableau si d'autres usages de l'IA
ont lieu.
