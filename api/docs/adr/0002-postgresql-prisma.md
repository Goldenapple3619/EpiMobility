# 0002 : PostgreSQL et Prisma

**Contexte.** Données relationnelles (étudiants, vœux, destinations, affectations) avec des contraintes
fortes (5 vœux distincts, un rang par vœu), et des données semi-structurées (règles, explications).

**Décision.** PostgreSQL 15 et l'ORM Prisma 6, avec migrations versionnées (`prisma/migrations`).

**Alternatives.**

- MongoDB : souple pour les règles, mais les contraintes d'unicité et les relations seraient à
  recoder.
- SQL brut ou Knex : plus de contrôle, mais plus de risque d'injection et pas de typage automatique.

**Conséquences.** Contraintes d'intégrité en base (`@@unique([studentId, rank])`...). Colonnes JSON
pour les règles, la photographie des entrées et les explications. Requêtes toujours paramétrées.
`prisma migrate deploy` au démarrage du conteneur.
