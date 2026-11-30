# Modèle de données

Source de vérité : [`prisma/schema.prisma`](../prisma/schema.prisma). Base PostgreSQL, identifiants UUID v4.
Toutes les données étudiantes sont **générées** ; les universités sont réelles, les partenariats fictifs.

```
User 1─0..1 Student 1─5 Wish *─1 University 1─* Photo
  │            │                     │
  │            └──* Assignment *─────┘ (0..1)
  ├─* Session                 │
  └─* Device            Simulation *─1 Ruleset
                                       (règles → Criterion par clé)
```

## Étudiant

### `User` : compte de connexion

| Champ          | Type              | Description                                           |
| -------------- | ----------------- | ----------------------------------------------------- |
| `id`           | UUID              | Identifiant                                           |
| `email`        | texte, unique     | Identifiant de connexion (`@ecole.test` pour la démo) |
| `passwordHash` | texte             | Hash Argon2id. Jamais renvoyé par l'API               |
| `role`         | `STUDENT`/`ADMIN` | Deux rôles seulement, vérifiés côté serveur           |
| `createdAt`    | date              | Création                                              |

### `Student` : profil étudiant (fictif)

| Champ                   | Type            | Description                                                               |
| ----------------------- | --------------- | ------------------------------------------------------------------------- |
| `id`                    | UUID            | Identifiant, utilisé par le moteur                                        |
| `userId`                | UUID, unique    | Compte associé                                                            |
| `firstName`, `lastName` | texte           | Tirés dans une liste de prénoms et noms courants (aucune personne réelle) |
| `gpa`                   | réel 0–4        | Moyenne générale sur 4                                                    |
| `englishTest`           | `TOEIC`/`IELTS` | Test passé                                                                |
| `englishScore`          | réel            | TOEIC 0–990 ou IELTS 0–9 ; converti en équivalent TOEIC par le moteur     |
| `associativeScore`      | réel 0–10       | Engagement associatif                                                     |
| `attributes`            | JSON            | Valeurs des critères ajoutés par l'admin : `{ "absences": 4 }`            |

### `Session` : session de connexion révocable

| Champ             | Type          | Description                                             |
| ----------------- | ------------- | ------------------------------------------------------- |
| `tokenHash`       | texte, unique | SHA-256 du token. Le token en clair n'est jamais stocké |
| `userId`          | UUID          | Propriétaire                                            |
| `ip`, `userAgent` | texte         | Contexte de création (IP réelle derrière le proxy)      |
| `expiresAt`       | date          | Expiration (`SESSION_TTL_HOURS`) ; purge à chaque login |

### `Device` : appareil mobile pour les notifications push

| Champ      | Type            | Description     |
| ---------- | --------------- | --------------- |
| `token`    | texte, unique   | Token Expo Push |
| `platform` | `IOS`/`ANDROID` | Plateforme      |
| `userId`   | UUID            | Propriétaire    |

## Université

### `University` : fiche université

| Champ                                      | Type            | Nature          | Description                                                                                            |
| ------------------------------------------ | --------------- | --------------- | ------------------------------------------------------------------------------------------------------ |
| `slug`                                     | texte, unique   | technique       | Clé stable, indépendante de l'UUID (sert au générateur)                                                |
| `name`, `city`, `country`                  | texte           | réel            | Identité                                                                                               |
| `continent`                                | enum (6)        | réel            | `EUROPE`, `ASIA`, `AFRICA`, `NORTH_AMERICA`, `SOUTH_AMERICA`, `OCEANIA`                                |
| `latitude`, `longitude`                    | réel            | réel, sourcé    | Coordonnées GPS (Wikipédia / GeoData)                                                                  |
| `description`                              | texte           | réel, rédigé    | Présentation                                                                                           |
| `fields`                                   | texte[]         | réel            | Domaines d'études (filtre `field`)                                                                     |
| `teachingLanguage`                         | texte           | réel            | Langue(s) d'enseignement (filtre `language`, recherche partielle)                                      |
| `localLife`                                | texte           | réel, rédigé    | Vie locale                                                                                             |
| `housingCost`, `foodCost`, `transportCost` | entier € / mois | réel, sourcé    | Estimations, voir [data.md](data.md)                                                                   |
| `monthlyCost`                              | entier € / mois | réel, sourcé    | Total estimé (filtre `maxMonthlyCost`)                                                                 |
| `seats`                                    | entier          | fictif cohérent | Places offertes                                                                                        |
| `minGpa`                                   | réel 0–4        | fictif cohérent | GPA minimum                                                                                            |
| `minEnglish`                               | entier 0–990    | fictif cohérent | Anglais minimum, équivalent TOEIC (filtre `maxEnglish`)                                                |
| `duration`, `period`, `fees`               | texte           | fictif cohérent | Infos pratiques                                                                                        |
| `sources`                                  | JSON            | —               | `[{ label, url, covers: ["identity" \| "description" \| "localLife" \| "costOfLiving" \| "photos"] }]` |

### `Photo` : photo sous licence libre

| Champ        | Type            | Description                                          |
| ------------ | --------------- | ---------------------------------------------------- |
| `kind`       | `CAMPUS`/`CITY` | Sujet                                                |
| `url`        | URL             | Fichier (Wikimedia)                                  |
| `author`     | texte           | Auteur, obligatoire                                  |
| `license`    | texte           | Licence libre (CC BY, CC BY-SA, CC0, domaine public) |
| `licenseUrl` | URL ?           | Texte de la licence                                  |
| `sourceUrl`  | URL ?           | Page Commons : auteur et licence vérifiables         |
| `alt`        | texte           | Texte alternatif, obligatoire                        |

## Vœu

### `Wish`

| Champ          | Type | Description                                   |
| -------------- | ---- | --------------------------------------------- |
| `studentId`    | UUID | Étudiant                                      |
| `universityId` | UUID | Destination (suppression bloquée si utilisée) |
| `rank`         | 1–5  | Ordre de préférence                           |

Contraintes : un rang par étudiant (`studentId, rank`) et une destination une seule fois (`studentId, universityId`).
Les 5 vœux sont remplacés d'un bloc (`PUT /me/wishes`), puis verrouillés dès qu'un résultat est publié.

## Règle

### `Criterion` : critère utilisable dans les règles

| Champ        | Type                     | Description                                                           |
| ------------ | ------------------------ | --------------------------------------------------------------------- |
| `key`        | texte, unique, camelCase | Clé utilisée dans les configurations (`gpa`, `absences`...)           |
| `label`      | texte                    | Libellé affiché                                                       |
| `source`     | `BUILTIN`/`ATTRIBUTE`    | Critère de base (GPA, anglais, vie associative) ou ajouté par l'admin |
| `min`, `max` | réel                     | Bornes de normalisation (valeur ramenée entre 0 et 1)                 |

## Jeu de règles

### `Ruleset` : jeu de règles **immuable et versionné**

| Champ     | Type           | Description                                                                                                                                                                                                                        |
| --------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version` | entier, unique | 1, 2, 3... ; aucune route de modification : on crée une nouvelle version                                                                                                                                                           |
| `name`    | texte          | Nom lisible                                                                                                                                                                                                                        |
| `rules`   | JSON           | Règles résolues : pondérations, seuils, bonus, départage. Les bornes `min`/`max` de chaque critère y sont **copiées** : modifier un critère ne change pas une configuration existante. Format : [rules-config.md](rules-config.md) |

## Affectation

### `Simulation` : une exécution d'algorithme

| Champ                      | Type                    | Description                                                                                                  |
| -------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `rulesetId`                | UUID                    | Version des règles utilisée                                                                                  |
| `algorithm`                | `GALE_SHAPLEY`/`BOSTON` | Algorithme                                                                                                   |
| `inputSnapshot`            | JSON                    | Copie complète des données d'entrée (étudiants, vœux, places) : permet le rejeu à l'identique                |
| `metrics`                  | JSON                    | `studentCount`, `assignedCount`, `firstWishRate`, `unassignedRate`, `averageRank`, `blockingPairs`, `stable` |
| `durationMs`               | réel                    | Temps de calcul de l'algorithme seul                                                                         |
| `published`, `publishedAt` | booléen, date           | Une seule simulation publiée à la fois ; publication = push                                                  |
| `replayOfId`               | UUID ?                  | Simulation d'origine en cas de rejeu                                                                         |

### `Assignment` : résultat d'un étudiant

| Champ                       | Type   | Description                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `simulationId`, `studentId` | UUID   | Unique par couple                                                                                                                                                                                                                                                                                                                       |
| `universityId`              | UUID ? | Destination obtenue, `null` si non affecté                                                                                                                                                                                                                                                                                              |
| `wishRank`                  | 1–5 ?  | Rang du vœu obtenu                                                                                                                                                                                                                                                                                                                      |
| `score`                     | réel   | Score calculé par les règles                                                                                                                                                                                                                                                                                                            |
| `explanation`               | JSON   | `status` (`ASSIGNED`/`UNASSIGNED`/`ELIMINATED`), `obtainedRank`, `score`, `elimination?`, `rejectedWishes[]` : pour chaque vœu mieux classé, `reason` = `FULL` (complet, dernier admis mieux classé, `lowestAdmittedScore`), `FILLED_EARLIER` (Boston : places prises à un tour précédent) ou `BELOW_UNIVERSITY_THRESHOLD` (`required`) |
