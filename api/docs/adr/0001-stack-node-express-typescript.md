# 0001 : Node.js, Express 5, TypeScript

**Contexte.** L'API sert le web et le mobile ; l'équipe connaît JavaScript. Le moteur d'affectation
doit être fiable et testable.

**Décision.** Node.js 22 (LTS), Express 5, TypeScript en mode strict (`noUncheckedIndexedAccess`).

**Alternatives.**

- NestJS : structure imposée et injection de dépendances, mais plus lourd pour une API de cette taille.
- Fastify : plus rapide, mais l'écosystème Express est plus connu de l'équipe ; la performance n'est
  pas un enjeu (moins d'une milliseconde par affectation).
- Python / FastAPI : bon choix aussi, mais une seule langue avec le front réduit le changement de
  contexte.

**Conséquences.** Express 5 gère les erreurs des handlers `async` sans try/catch. Le typage strict
détecte tôt les accès hors tableau dans le moteur. Eslint, Prettier et Vitest complètent la chaîne.
