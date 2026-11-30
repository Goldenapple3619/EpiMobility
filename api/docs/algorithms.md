# Algorithmes d'affectation

Deux algorithmes, dans [`src/engine/`](../src/engine) (TypeScript pur, sans Express ni base de données) :

- **Gale-Shapley** (mariage stable, acceptation différée) : `galeShapley.ts`
- **Boston** (acceptation immédiate) : `boston.ts`

Ils partagent la même préparation (`allocation.ts`) : même score, mêmes éliminations, même ordre.

## Préparation commune

1. **Score** de chaque étudiant : somme pondérée des critères normalisés (0–1) + bonus (`score.ts`).
2. **Élimination** : un étudiant sous un seuil éliminatoire de la configuration ne participe pas
   (`ELIMINATED`).
3. **Ordre total** (`ranking.ts`) : score décroissant, puis critères de départage, puis identifiant.
   Deux étudiants ne sont jamais à égalité : le résultat est **déterministe**.
4. **Éligibilité** (`eligibility.ts`) : une destination n'admet que les étudiants au-dessus de son GPA
   et de son anglais minimum.

Les destinations ont toutes la même préférence sur les étudiants (l'ordre ci-dessus), filtrée par
leurs seuils.

## Gale-Shapley : acceptation différée

**Principe.** Tant qu'un étudiant libre a encore un vœu non tenté, il candidate à son meilleur vœu
restant. La destination garde **provisoirement** ses meilleurs candidats dans la limite de ses places
et rejette le moins bien classé si elle déborde ; le rejeté redevient libre. Rien n'est définitif avant
la fin.

**Propriété.** Le résultat est **stable** : aucune paire étudiant–destination ne se préfère
mutuellement à son affectation. C'est aussi la meilleure affectation stable pour chaque étudiant, et
déclarer ses vrais vœux est toujours la meilleure stratégie (aucun intérêt à mentir).

**Complexité.** Chaque étudiant candidate au plus `V` fois (V = 5 vœux). Chaque candidature insère
l'étudiant dans la liste triée de la destination, de taille ≤ `P + 1` (P = places) : O(P).
Total : **O(E · V · P)**, plus O(E log E) pour le tri initial, E étant le nombre d'étudiants.
Mémoire O(E + D), D étant le nombre de destinations.

## Boston : acceptation immédiate

**Principe.** Tour 1 : chaque destination examine tous les premiers vœux et admet **définitivement** les
meilleurs dans la limite de ses places. Tour 2 : les non-affectés tentent leur 2e vœu dans les places
restantes. Et ainsi de suite jusqu'au 5e tour.

**Propriété.** Favorise les premiers vœux, mais **n'est pas stable** : un étudiant mieux classé peut
perdre une place prise au tour précédent par un étudiant moins bien classé qui l'avait demandée en 1er
(raison `FILLED_EARLIER` dans son explication). Il incite aussi à ne pas déclarer ses vrais vœux.

**Complexité.** `V` tours ; à chaque tour on regroupe les candidats O(E) et on trie ceux de chaque
destination O(E log E). Total : **O(V · E log E)**.

## Vérification automatique de la stabilité

`stability.ts` compte les **paires bloquantes** : pour chaque étudiant non éliminé et chaque vœu
**mieux classé** que celui obtenu, si l'étudiant est éligible et que la destination a une place libre ou
préfère cet étudiant à son dernier admis, la paire est bloquante. Complexité O(E · V) après un tri
O(E log E) des admis.

- Calculée à **chaque** simulation : `metrics.blockingPairs` et `metrics.stable`.
- Testée : 0 paire bloquante pour Gale-Shapley sur 1000 étudiants, dans les 3 scénarios
  (`tests/engine/algorithms.test.ts`, `tests/engine/stability.test.ts`), et détection vérifiée sur une
  affectation instable construite à la main.

## Indicateurs comparés

| Indicateur       | Définition                                                    |
| ---------------- | ------------------------------------------------------------- |
| `firstWishRate`  | Part des étudiants qui obtiennent leur 1er vœu                |
| `unassignedRate` | Part des étudiants sans affectation (dont éliminés)           |
| `averageRank`    | Rang moyen du vœu obtenu, parmi les affectés (1 = meilleur)   |
| `blockingPairs`  | Nombre de paires bloquantes (0 = stable)                      |
| `durationMs`     | Temps de l'algorithme seul (hors préparation et explications) |

## Protocole

Script : [`scripts/benchmark.ts`](../scripts/benchmark.ts), lancé avec `npm run bench` (ou
`npm run bench -- --md` pour obtenir le tableau ci-dessous).

- **Destinations** : les 100 destinations réelles du jeu de démo (979 places).
- **Étudiants** : 1000, générés avec la seed 42 (reproductible).
- **Règles** : configuration par défaut (GPA 0,6 ; anglais 0,3 ; vie associative 0,1 ; départage GPA).
- **Scénarios** : `BALANCED` ; `OVERSUBSCRIBED` (10 % des destinations 10 fois plus demandées) ;
  `WEAK_ENGLISH` (cohorte faible en anglais : TOEIC moyen 620 au lieu de 780).
- **Temps** : médiane de 21 exécutions après 3 exécutions de chauffe, mesurée avec `performance.now()`.

## Résultats

Machine : Apple M1, Node.js 26, macOS. Date : 30/11/2026.

| Scénario       | Algorithme   | 1er vœu | Non affectés | Rang moyen | Paires bloquantes | Temps médian (ms) |
| -------------- | ------------ | ------- | ------------ | ---------- | ----------------- | ----------------- |
| BALANCED       | GALE_SHAPLEY | 57,9 %  | 23,6 %       | 1,44       | 0                 | 0,79              |
| BALANCED       | BOSTON       | 66,3 %  | 22,0 %       | 1,28       | 281               | 0,56              |
| OVERSUBSCRIBED | GALE_SHAPLEY | 37,9 %  | 25,7 %       | 1,96       | 0                 | 0,74              |
| OVERSUBSCRIBED | BOSTON       | 45,8 %  | 26,4 %       | 1,63       | 242               | 0,63              |
| WEAK_ENGLISH   | GALE_SHAPLEY | 39,1 %  | 38,7 %       | 1,62       | 0                 | 0,70              |
| WEAK_ENGLISH   | BOSTON       | 52,0 %  | 38,6 %       | 1,24       | 356               | 0,58              |

## Lecture

- **Boston donne plus de premiers vœux** (+8 à +13 points) et un meilleur rang moyen, mais avec des
  centaines de paires bloquantes : des étudiants mieux classés sont écartés au profit d'autres qui
  avaient simplement mis la destination en 1er. C'est injuste selon le score, et cela pousse à
  « jouer » ses vœux au lieu de les déclarer sincèrement.
- **Gale-Shapley est toujours stable** (0 paire bloquante) : à score égal, l'affectation est
  justifiable pour chaque étudiant, et l'explication « pourquoi pas mon vœu précédent » est simple
  (complet, et le dernier admis avait un meilleur score ; ou seuil non atteint).
- **Le taux de non-affectés est quasi identique** entre les deux : il dépend surtout des places et des
  seuils, pas de l'algorithme. Les scénarios de tension le montrent : destinations surdemandées → moins
  de premiers vœux ; cohorte faible en anglais → beaucoup plus de non-affectés (seuils non atteints).
- **Le temps de calcul est négligeable** pour 1000 étudiants (moins d'une milliseconde) : il ne départage
  pas les algorithmes.

**Choix par défaut recommandé : Gale-Shapley**, pour la stabilité et l'équité. Boston reste disponible
pour comparer (mode « et si »).
