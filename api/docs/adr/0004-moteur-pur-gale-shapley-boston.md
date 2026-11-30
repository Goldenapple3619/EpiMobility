# 0004 : Moteur d'affectation pur, Gale-Shapley et Boston

**Contexte.** Le sujet demande au moins deux algorithmes, dont un mariage stable, comparés en chiffres,
avec vérification automatique de la stabilité.

**Décision.** `src/engine/` est du TypeScript pur (aucun import d'Express ni de Prisma). Algorithmes :
Gale-Shapley (acceptation différée, stable) et Boston (acceptation immédiate, le plus courant dans
les vœux scolaires réels, non stable). Ordre total des étudiants (score, départage, id) pour un résultat
déterministe. Les paires bloquantes sont comptées à chaque simulation.

**Alternatives.** Top Trading Cycles (efficace au sens de Pareto mais non stable, plus difficile à
expliquer) ; programmation linéaire (optimale selon un objectif, mais lourde et opaque pour les
étudiants).

**Conséquences.** Tests unitaires sans base ; benchmark direct (`npm run bench`) ; explication
« pourquoi pas mon vœu précédent » calculée par le moteur. Résultats : [algorithms.md](../algorithms.md).
