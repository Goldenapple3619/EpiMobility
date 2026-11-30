# 0006 : Validation zod et format d'erreur unique

**Contexte.** Toute entrée doit être validée (OWASP), les erreurs de formulaire doivent être liées au
champ en cause, et la documentation des endpoints doit rester juste.

**Décision.** Chaque route valide ses entrées avec un schéma zod. Une erreur de validation renvoie
`400 { error: { code: "VALIDATION_ERROR", message, details: [{ field, message }] } }`, où `field`
est le chemin du champ (`universityIds.2`, `rules.criteria.0.weight`). Toutes les erreurs ont la même
forme `{ error: { code, message, details? } }`, avec un `code` stable que le front peut traduire. La
spécification OpenAPI est générée à partir des mêmes schémas.

**Conséquences.** Le front affiche chaque message sous son champ. Une erreur inattendue renvoie 500
sans détail technique au client, et la trace complète dans les logs.
