# Front-end — architecture et conventions

## Objectif

Application web React, TypeScript et Vite, hébergée sous `web/` dans le dépôt EpiMobility.
Les interfaces étudiant et administration consomment la même API REST que l'application mobile.

## Structure

| Dossier | Responsabilité |
| --- | --- |
| `src/app/` | Point d'entrée applicatif, configuration et providers globaux |
| `src/pages/` | Pages assemblées depuis les fonctionnalités et composants |
| `src/layouts/` | Layouts public, étudiant et administration (en-tête, menus, fil d'Ariane) |
| `src/features/` | Fonctionnalités métier autonomes (catalogue, vœux, administration) |
| `src/components/` | Composants UI réutilisables, sans accès direct à l'API |
| `src/hooks/` | Hooks React réutilisables |
| `src/lib/` | Utilitaires indépendants de React |
| `src/services/` | Clients HTTP, adaptateurs et erreurs normalisées |
| `src/styles/` | Styles transversaux et tokens du design system |
| `src/types/` | Types partagés par plusieurs fonctionnalités |
| `src/mocks/` | Données de démonstration séparées de l'API réelle |
| `src/test/` | Configuration et utilitaires de test (Vitest, Testing Library) |

## Conventions

- **Composants et pages :** PascalCase (`InfoCard.tsx`, `HomePage.tsx`).
- **Hooks :** `useNomDuHook.ts`, un seul objectif par hook.
- **Fonctions, constantes locales et variables :** camelCase ; constantes globales immuables explicites.
- **Types et interfaces :** PascalCase ; éviter `any` et les affirmations de type inutiles.
- **Imports :** alias `@/` vers `src/` pour les imports internes ; imports relatifs acceptés à l'intérieur d'un même module.
- **Responsabilités :** aucun appel HTTP dans les composants de présentation ; passer par `services/` ou les modules `features/`.
- **Données :** ne jamais présenter comme réels des établissements ou coûts inventés ; sourcer les destinations réelles.
- **Sécurité :** ne stocker aucun secret dans les variables client `VITE_`; les contrôles d'autorisation restent obligatoires côté API.
- **Accessibilité :** HTML sémantique, libellés explicites, navigation clavier, focus visible, WCAG 2.2 AA.

## Routage

- Routeur : React Router (`createBrowserRouter`), configuration dans `src/app/routes.tsx`.
- **Routes nommées :** toute URL interne provient de `src/app/paths.ts` ; ne pas écrire de chemin en dur.
- Chaque route déclare `handle.title` (titre d'onglet) et, dans les espaces connectés, `handle.crumb` (fil d'Ariane).
- Les menus utilisent `NavLink` : le lien actif reçoit `aria-current="page"` et un soulignement visible.
- Au changement de page, le focus est placé sur `<main id="main-content">`.
- `RequireRole` n'affiche un espace qu'au rôle prévu ; un écran refusé n'est jamais monté.
  **Ce n'est pas une mesure de sécurité** : l'API doit authentifier et autoriser chaque requête.
- **Authentification (WEB-08)** : formulaire identifiant / mot de passe sur `/connexion`.
  En mode mock, comptes fictifs (voir `API_CONTRACTS.md` §7). En mode `http`, aucun accès simulé
  n'est possible et le formulaire reste masqué tant que le contrat backend n'est pas validé
  (`HTTP_AUTH_CONTRACT_VALIDATED`).
- `SessionProvider` relit le profil via `api.auth.me()` au chargement (`RequireRole` affiche
  « Vérification de votre session… » en attendant), surveille l'échéance `sessionExpiresAt` et
  fournit aux pages une API enveloppée : **toute réponse 401 d'une route de données termine la
  session** et renvoie vers `/connexion` (message « Session expirée », retour à la page demandée,
  paramètres d'URL compris).
- Messages d'échec de connexion génériques (`features/auth/loginErrors.ts`) ; aucun jeton ni mot
  de passe n'est stocké dans le navigateur.
- **Déconnexion** : l'interface est toujours fermée, mais si `POST /auth/logout` échoue (réseau,
  5xx), `signOut()` renvoie `'failed'` et un avertissement persistant (« Déconnexion non
  confirmée par le serveur ») propose « Réessayer la déconnexion ». Un 401 vaut confirmation
  (session déjà fermée). Ne jamais présenter un échec serveur comme une déconnexion réussie.

### Prérequis d'hébergement (à coordonner avec le pôle Infrastructure)

- Le serveur doit renvoyer `index.html` pour toute URL de l'application (fallback SPA),
  sinon un rechargement de `/etudiant/catalogue` renvoie une 404 serveur.
- Si l'application est servie sous un préfixe (ex. `/panel/`), le définir via l'option `base`
  de Vite : le routeur l'utilise automatiquement comme `basename`.

## Accès aux données (API et mode mock)

- Les pages obtiennent l'API via `useApi()` (`src/services/api`) et chargent leurs données avec
  `useAsyncResource` (chargement, erreur, relance, annulation automatique).
- Ne jamais appeler `fetch` directement : passer par le client centralisé `src/services/http/httpClient.ts`.
- `VITE_API_MODE=mock` (activé par `.env.development`) sert des données fictives locales et affiche
  un bandeau « Mode démonstration » ; `http` interroge `VITE_API_BASE_URL`. Aucun repli automatique.
- Le mode mock est **interdit en production** et exclu du bundle. Seul `services/api/mockApi.ts`
  importe `src/mocks/` (test `mockIsolation.test.ts`) ; `npm run check:bundle` contrôle `dist/`.
- Les types métier (`src/types/domain.ts`) et les routes sont **provisoires** : voir
  [`API_CONTRACTS.md`](./API_CONTRACTS.md), notamment la liste des points à valider avec le Backend.
- Variables `VITE_*` documentées dans `.env.example` : elles sont publiques, aucun secret.

## Carte interactive (WEB-11)

Vue « Carte » du catalogue (`?vue=carte`), mêmes filtres que la liste.

> Paramètres d'URL du catalogue (`catalogueParams.ts`) : valeurs contrôlées par
> `Object.hasOwn` sur des listes fermées (jamais l'opérateur `in`, qui accepte `constructor`,
> `toString`…), page entière décimale stricte bornée à 10 000, recherche limitée à 100 caractères ;
> toute valeur inconnue ou malformée est ignorée. Code : `src/features/map/`.

| Élément | Choix | Licence |
| --- | --- | --- |
| Fond de carte | Natural Earth 1:110m, via le paquet `world-atlas@2.0.2` (fichier `land-110m.json` embarqué) | données Natural Earth : **domaine public** ; paquet : ISC |
| Conversion TopoJSON | `topojson-client@3.1.0` | ISC |
| Projection et tracé | `d3-geo@3.1.1` (projection Natural Earth, découpe de l'antiméridien) | ISC (dépendances `d3-array`, `internmap` : ISC) |

- **Pourquoi pas Leaflet/OpenLayers + tuiles OSM ?** La CSP Nginx (`img-src 'self' data:`,
  `connect-src 'self'`) bloque toute tuile externe, et la configuration Nginx est hors du
  périmètre front-end. La carte est donc un SVG **entièrement local** : aucune requête externe,
  aucun style en ligne (attributs SVG et classes CSS uniquement), aucune clé d'API.
- Le module est chargé à la demande (`React.lazy`) : le fond de carte n'alourdit pas le bundle
  principal.
- Accessibilité : marqueurs = liens focalisables (nom, ville, pays, « voir la fiche ») ; carte
  déplaçable au clavier (flèches, `+`/`−`) et par boutons ; lien « Passer la carte » ; **liste
  textuelle complète** des mêmes destinations sous la carte (alternative sans carte), y compris
  celles sans position.
- Coordonnées absentes ou invalides (non numériques, latitude hors ±90, longitude hors ±180) :
  exclues de la carte, comptées dans un message et signalées « position non disponible » dans la
  liste (`lib/geo.ts`, `features/map/mapPoints.ts`).
- La carte charge toutes les destinations filtrées (pages de 100, contrat actuel) ; au-delà de
  1 000, elle s'affiche partiellement avec un avertissement. Un endpoint dédié (points légers)
  est proposé au Backend (`API_CONTRACTS.md` §6).

## Vœux (WEB-12)

- Page `/etudiant/voeux` : brouillon local de 0 à 5 vœux, enregistré à la demande
  (`PUT /me/wishes`) ; validation finale (`POST /me/wishes/submit`) uniquement avec exactement
  5 vœux distincts, après confirmation dans une fenêtre modale.
- Réorganisation **sans glisser-déposer** : boutons « Monter », « Descendre », « Remplacer »,
  « Retirer » (nom de la destination dans le libellé accessible). Après chaque action, le focus
  reste sur un bouton du même vœu ou sur un élément voisin stable, jamais sur `<body>`, et une
  zone `role="status"` annonce le résultat.
- Les règles pures (limites, doublons) sont dans `features/wishes/wishDraft.ts` ; le serveur
  reste l'autorité (erreurs 403/409/422 affichées, brouillon conservé en cas d'échec réseau).
- Brouillon non enregistré : badge « Modifications non enregistrées » et avertissement natif
  du navigateur avant de quitter la page.
- Date limite : `useDeadlinePassed` arme un minuteur sur l'échéance ; si la campagne expire page
  ouverte, la page passe en lecture seule, l'expiration est annoncée, le focus est replacé sur le
  message et la fenêtre de validation se ferme (même chose pour « Ajouter à mes vœux »).

## Bibliothèque de composants UI

Les composants partagés sont dans `src/components/ui/` et s'importent depuis `@/components/ui`.
Leur démonstration (tous les états) est visible sur la route interne **`/composants`**,
volontairement absente des menus.

| Besoin | Composant |
| --- | --- |
| Action | `Button` (`primary`, `secondary`, `ghost`, `danger` ; `isLoading`, `disabled`) |
| Navigation | `TextLink` (interne ou `external`), `ButtonLink` |
| Saisie | `TextField`, `SelectField`, `Checkbox`, `RadioGroup` (props `label`/`legend`, `hint`, `error`, `required`) |
| Validation | `ErrorSummary` + messages de `@/lib/validation` |
| Présentation | `Card`, `Badge`, `Table` (états chargement/erreur/vide intégrés) |
| Retour utilisateur | `Alert` (en ligne), `useToast` (notifications), `Modal` |
| États | `LoadingState`, `EmptyState`, `ErrorState` (avec « Réessayer ») |

Règles :

- Ne pas recréer un bouton, un champ ou une alerte avec des classes ad hoc : étendre le composant.
- Quand un élément focalisé disparaît (alerte ou notification fermée, déconnexion), le focus est
  déplacé vers un élément stable ; il ne doit jamais retomber sur `<body>`.
- Une erreur s'affiche toujours avec une icône **et** un texte (préfixe « Erreur : »), jamais par la seule couleur.
- Les composants UI n'appellent jamais l'API ; ils reçoivent données et callbacks en props.
- Les couleurs d'état sont des tokens (`--color-danger`, `--color-success`…) dont le contraste est documenté dans `tokens.css`.
- Les tests d'accessibilité utilisent `expectNoAxeViolations` (`src/test/axe.ts`) ; le contraste n'étant pas
  calculé par jsdom, il se vérifie dans un navigateur.

## Créer une page ou un composant

1. Créer la page en `src/pages/NouvellePage.tsx` ou un composant en `src/components/NouveauComposant.tsx`.
2. Exposer un composant React nommé, avec des props TypeScript précises.
3. Déplacer la logique spécifique dans `features/`, les appels réseau dans `services/`.
4. Utiliser les imports `@/...` lorsque la référence sort du dossier courant.
5. Vérifier le rendu et l'accessibilité, puis exécuter les validations ci-dessous.

## Commandes

Depuis `web/` :

```bash
npm ci
npm run dev
npm run lint
npm run format:check
npm run typecheck
npm run test
npm run build
npm run check:bundle   # après le build : aucune donnée mock dans dist/
```

Les tests (`*.test.ts(x)`) utilisent Vitest, jsdom et Testing Library. Privilégier les requêtes
par rôle et nom accessible (`getByRole`) et `user-event` pour simuler clavier et souris.

Pour corriger uniquement le formatage des sources et configurations : `npm run format`.

## Branches et revue

Une issue = une branche `feature/web-XX` = une pull request relue. La branche `dev` reçoit
les fonctionnalités validées ; `main` sert au déploiement. Les PR doivent mentionner l'issue,
les tests réalisés et les limites connues.

Les modifications Docker, Nginx, CI/CD et déploiement sont coordonnées avec le pôle Infrastructure.
