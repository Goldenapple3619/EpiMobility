# Format de configuration des règles

L'administration crée une configuration avec `POST /api/rulesets`. Une configuration n'est
**jamais modifiée** : chaque changement crée une nouvelle version (`version` = précédente + 1).
Une simulation référence sa version, et garde une copie de ses données d'entrée : elle peut être rejouée
à l'identique (`POST /simulations/{id}/replay`, réponse `identical: true`).

## Exemple commenté

Le JSON n'accepte pas les commentaires : retirer les lignes `//` avant envoi.

```jsonc
{
  "name": "Priorité au GPA, anglais éliminatoire",
  "rules": {
    // Critères pondérés. Chaque valeur est ramenée entre 0 et 1 avec les bornes du critère
    // (GET /criteria), puis multipliée par son poids. Score = somme + bonus.
    "criteria": [
      { "key": "gpa", "weight": 0.6 }, // GPA 0–4
      { "key": "english", "weight": 0.3, "threshold": 400 }, // équivalent TOEIC 0–990 ;
      // sous 400 : éliminé (status ELIMINATED)
      { "key": "associative", "weight": 0.05 }, // vie associative 0–10
      { "key": "projetPerso", "weight": 0.05 }, // critère ajouté par l'admin (voir plus bas)
    ],

    // Bonus : points ajoutés au score si la valeur atteint `atLeast`
    "bonuses": [{ "key": "associative", "atLeast": 8, "points": 0.02 }],

    // Départage à score égal, dans l'ordre (valeur la plus haute d'abord),
    // puis identifiant de l'étudiant : l'ordre est toujours total, donc reproductible
    "tieBreak": ["gpa", "english"],
  },
}
```

Les poids doivent être positifs ou nuls. Pour pénaliser un critère (ex. absences), créer un critère
croissant à la place (ex. `assiduite`). Une erreur indique le champ en cause, par exemple
`{ "field": "rules.criteria.3.weight", "message": "..." }`.

## Champs

| Champ              | Obligatoire | Règle                                                                                                                |
| ------------------ | ----------- | -------------------------------------------------------------------------------------------------------------------- |
| `name`             | oui         | Texte non vide                                                                                                       |
| `rules.criteria[]` | oui, ≥ 1    | `key` = clé existante dans `/criteria`, `weight` ≥ 0, `threshold` optionnel (seuil éliminatoire sur la valeur brute) |
| `rules.bonuses[]`  | non         | `key`, `atLeast` (valeur brute), `points` (ajoutés au score)                                                         |
| `rules.tieBreak[]` | non         | Clés de critères, par priorité                                                                                       |

Toute clé inconnue renvoie `400 UNKNOWN_CRITERION` avec la liste des clés en cause.

## Toujours appliqué, quelle que soit la configuration

- Les seuils propres à chaque destination (`minGpa`, `minEnglish`) : un étudiant sous le seuil ne peut
  pas y être admis (raison `BELOW_UNIVERSITY_THRESHOLD` dans son explication).
- L'anglais est converti en équivalent TOEIC (IELTS → TOEIC via les niveaux CECRL, `src/lib/english.ts`).

## Ajouter un critère sans toucher au code

1. `POST /criteria` `{ "key": "projetPerso", "label": "Projet personnel", "min": 0, "max": 20 }`
2. Renseigner les valeurs : `PATCH /students/{id}/attributes` `{ "projetPerso": 14 }`,
   ou regénérer la cohorte (`POST /generator/run`), qui tire aussi des valeurs pour les critères ajoutés.
3. L'utiliser dans une nouvelle configuration : `{ "key": "projetPerso", "weight": 0.15 }`.

## Comparer deux configurations (mode « et si »)

`POST /simulations/what-if` lance deux simulations sur les mêmes données et renvoie les deux résultats,
le nombre d'étudiants dont l'affectation change (`changedStudents`) et l'écart de chaque indicateur
(`deltas` : `firstWishRate`, `unassignedRate`, `averageRank`, `blockingPairs`).

```json
{
  "a": { "rulesetId": "<v1>", "algorithm": "GALE_SHAPLEY" },
  "b": { "rulesetId": "<v2>", "algorithm": "GALE_SHAPLEY" }
}
```
