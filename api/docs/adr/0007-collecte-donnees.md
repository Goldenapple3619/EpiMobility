# 0007 : Collecte automatisée et sourcée des données réelles

**Contexte.** 100 destinations réelles ; chaque donnée réelle doit être sourcée ; photos sous licence
libre, créditées, sans logo ; toute donnée produite par une IA doit être vérifiée et rattachée à une
source réelle.

**Décision.** Séparer ce qui est rédigé (`universities.source.json`) de ce qui est collecté par
script (`scripts/build-universities.ts`) : coordonnées et photos depuis Wikipédia et Wikimedia Commons
(auteur et licence lus dans les métadonnées, filtre automatique des licences non libres et des logos),
coût de la vie estimé à partir du niveau des prix de la Banque mondiale. Données fictives (places,
seuils) dérivées d'un niveau de sélectivité.

**Alternatives.** Saisie manuelle de 100 fiches : lente, sources et licences difficiles à garantir.
Scraping de sites de coût de la vie : conditions d'utilisation restrictives.

**Conséquences.** Collecte reproductible et vérifiable (`npm run data:build`). Des tests garantissent
sources, licences et cohérence. Limites : coût de la vie au niveau du pays, panier de référence
hypothétique ; textes rédigés à relire par l'équipe (voir [data.md](../data.md)).
