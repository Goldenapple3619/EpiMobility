# Architecture de l'API

Une seule API REST (`/api`) sert la plateforme web et l'application mobile : un vœu saisi sur
l'une apparaît sur l'autre, sans synchronisation spécifique.

```
 Navigateur (cookie sid)      App mobile (Bearer + catalogue hors ligne, ETag)
            \                    /
         reverse proxy HTTPS (TLS, X-Forwarded-For)
                     |
   ┌─────────────── API Express ───────────────┐
   │ helmet · CORS · rate limit · JSON · logs   │  app.ts
   │ routes.ts → modules/<nom>/routes.ts        │  valider (zod) → service → répondre
   │            → modules/<nom>/service.ts      │  logique métier + Prisma
   │ engine/      moteur d'affectation pur      │  aucune dépendance HTTP ni base
   │ generator/   cohorte reproductible pure    │
   │ errorHandler : { error: { code, message, details[field] } }
   └──────────────────┬─────────────────────────┘
                      │ Prisma (requêtes paramétrées), sslmode=require hors réseau privé
                 PostgreSQL

   Expo Push ← publication des résultats (lib/push.ts)
```

## Couches

| Couche               | Rôle                                                 | Ne connaît pas  |
| -------------------- | ---------------------------------------------------- | --------------- |
| `routes.ts` (module) | Valider l'entrée (zod), appeler le service, répondre | La base         |
| `service.ts`         | Logique métier, accès base (Prisma)                  | Express         |
| `engine/`            | Score, Gale-Shapley, Boston, stabilité, explications | Express, Prisma |
| `generator/`         | Génération reproductible des étudiants               | Express, Prisma |
| `lib/`               | Outils transverses (hash, tokens, push, logs...)     | —               |
| `middlewares/`       | Authentification, rôles, limites, erreurs            | —               |

Le moteur et le générateur étant purs, ils sont testés sans base (`tests/engine`, `tests/generator`)
et le benchmark les appelle directement.

## Modules

| Module         | Routes                                         | Accès             |
| -------------- | ---------------------------------------------- | ----------------- |
| `health`       | `/health`, `/health/ready`                     | public            |
| `meta`         | `/meta` (mentions à afficher)                  | public            |
| `auth`         | `/auth/login`, `/logout`, `/logout-all`, `/me` | public / connecté |
| `universities` | catalogue, filtres, fiches, CRUD               | connecté / admin  |
| `me`           | vœux, résultat, appareils                      | étudiant          |
| `students`     | liste, détail, critères ajoutés                | admin             |
| `generator`    | regénérer la cohorte                           | admin             |
| `criteria`     | critères du moteur                             | admin             |
| `rulesets`     | versions des règles                            | admin             |
| `simulations`  | lancer, comparer, « et si », rejouer, publier  | admin             |
| `stats`        | tableau de bord                                | admin             |

Référence complète : Swagger UI sur `/api/docs`, spécification sur `/api/docs/openapi.json`
(générée depuis les schémas zod : impossible qu'elle diverge de la validation réelle).

## Sécurité (OWASP Top 10)

| Risque           | Mesure                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Contrôle d'accès | `authenticate` + `requireRole` sur chaque routeur ; l'étudiant n'a que `/me` (son id vient de la session, jamais de la requête) |
| Cryptographie    | Argon2id ; tokens 256 bits, seul le SHA-256 est stocké ; HTTPS au proxy ; `sslmode=require` vers une base distante              |
| Injection        | zod sur toutes les entrées ; Prisma paramétré, aucune requête SQL concaténée                                                    |
| Conception       | Sessions révocables (logout, logout-all), expirées purgées ; vœux verrouillés après publication                                 |
| Configuration    | `helmet`, CORS par liste blanche, variables validées au démarrage, erreurs 500 sans détail                                      |
| Composants       | Lockfile, `npm audit` en CI                                                                                                     |
| Authentification | Rate limit strict sur le login (10 / 15 min / IP) ; message et temps de réponse identiques que l'email existe ou non            |
| Intégrité        | Configurations immuables ; simulations rejouables à l'identique                                                                 |
| Journalisation   | Logs JSON (pino) ; `authorization`, `cookie`, `set-cookie`, mots de passe et tokens masqués                                     |
| SSRF             | Aucune URL fournie par l'utilisateur n'est appelée (seul Expo Push, URL fixe)                                                   |

Derrière le reverse proxy, `TRUST_PROXY` = nombre de proxies : Express lit la vraie IP du client dans
`X-Forwarded-For`, utilisée par le rate limiting et enregistrée dans la session.

## Démarrage en conteneur

`docker-entrypoint.sh` : `prisma migrate deploy`, puis seed (ignoré si déjà présent, désactivable avec
`SEED_ON_START=false`), puis serveur. `HEALTHCHECK` sur `/api/health/ready` (serveur et base).
L'URL de la base est lue dans `DATABASE_URL`, ou construite à partir de `POSTGRES_USER`,
`POSTGRES_PASSWORD`, `POSTGRES_DB`, `DB_HOST`, `DB_PORT`, `DB_SSLMODE`.

## Décisions

Voir le journal des décisions : [adr/](adr/).
