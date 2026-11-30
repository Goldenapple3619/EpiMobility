# Données : collecte, sources, licences, générateur

## Vue d'ensemble

| Donnée                                    | Nature          | Fichier / code                                            |
| ----------------------------------------- | --------------- | --------------------------------------------------------- |
| Liste des 100 universités, textes rédigés | réel, rédigé    | `prisma/data/universities.source.json`                    |
| Coordonnées GPS, photos, coût de la vie   | réel, collecté  | `scripts/build-universities.ts`                           |
| Places, seuils, durée, période, frais     | fictif cohérent | `scripts/build-universities.ts` (`TIERS`)                 |
| Fiches complètes chargées par le seed     | résultat        | `prisma/data/universities.json` (ne pas éditer à la main) |
| 1000 étudiants                            | généré          | `src/generator/` (seed 42 au chargement)                  |

Régénérer les fiches : `npm run data:build` (réseau requis), relire le diff, lancer `npm test`
(`tests/data/universities.test.ts` vérifie sources, licences, cohérence), puis commiter.

## Universités

100 universités réelles, 6 continents habités : Europe 36, Asie 20, Amérique du Nord 15,
Afrique 11, Amérique du Sud 10, Océanie 8. Partenariats **fictifs**.

Pour chacune, `universities.source.json` contient : nom, ville, pays, continent, langue(s)
d'enseignement, domaines, site officiel, titre de la page Wikipédia de l'université et de la ville,
niveau de sélectivité (1 à 3), présentation et vie locale (texte court rédigé).

**Sources.** Chaque fiche liste ses sources dans `sources[]`, avec la rubrique couverte (`covers`) :
site officiel et page Wikipédia de l'université (`identity`, `description`), page Wikipédia de la
ville (`localLife`), Banque mondiale (`costOfLiving`), Wikimedia Commons (`photos`). La date de
consultation figure dans le libellé.

## Coordonnées GPS

API MediaWiki (`prop=coordinates`) sur la page Wikipédia anglaise de l'université ; à défaut, celles
de la ville (12 fiches, signalées par le script). Arrondies à 5 décimales (environ 1 m).

## Photos

- Image principale (`pageimage`) de la page Wikipédia de l'université (photo `CAMPUS`) et de la
  ville (photo `CITY`), hébergée sur **Wikimedia Commons**. Jamais d'image prise sur un moteur de
  recherche ni sur le site d'une université.
- Auteur et licence lus dans les métadonnées Commons (`extmetadata` : `Artist`, `LicenseShortName`,
  `LicenseUrl`). La page Commons de chaque fichier est stockée dans `sourceUrl` pour vérification.
- **Conservées uniquement** : licences CC BY, CC BY-SA, CC0, domaine public, avec un auteur.
  **Exclues** : licences NC ou ND, fichiers sans auteur, et **tout logo** (nom de fichier, catégorie
  ou description Commons contenant logo, sceau, blason, emblème, wordmark...).
- Résultat : 113 photos pour 95 destinations ; 5 fiches sans photo libre exploitable
  (`photos: []`, à gérer à l'affichage).
- Texte alternatif généré en français à partir du sujet (`Vue de Munich`), complété par le titre
  Commons quand il existe.
- Crédit à afficher : `Photo : {author}, {license}` avec lien vers `sourceUrl`.

## Coût de la vie

**Méthode.** Estimation mensuelle en euros = panier de référence × niveau des prix du pays par
rapport à la France.

- **Niveau des prix** (réel, sourcé) : Banque mondiale, rapport du facteur de conversion PPA de la
  consommation des ménages (`PA.NUS.PRVT.PP`) au taux de change officiel (`PA.NUS.FCRF`), **la même
  année** pour les deux, la plus récente disponible, divisé par celui de la France.
- **Panier de référence** (hypothèse du groupe, à remplacer par un budget étudiant sourcé si
  disponible) : logement 550 €, alimentation 300 €, transport 40 €, divers 150 €.
- Arrondi à 10 €. Total mensuel = les 4 postes.

**Limites, à afficher comme « estimation »** : niveau national (Munich et Berlin ont le même coût) ;
le logement varie bien plus que la moyenne nationale ; Taïwan est absent des données de la Banque
mondiale, donc **coût inconnu** (`null`, la fiche est exclue du filtre « coût max »).

## Données fictives cohérentes

Calculées de façon reproductible (aléatoire initialisé par le slug) selon le niveau de sélectivité :

| Niveau            | Places | GPA min   | Anglais min (TOEIC) | Nombre |
| ----------------- | ------ | --------- | ------------------- | ------ |
| 1, très sélective | 3–6    | 3,30–3,60 | 800–880             | 33     |
| 2, sélective      | 8–13   | 2,70–3,00 | 650–750             | 40     |
| 3, ouverte        | 12–18  | 2,00–2,50 | 450–600             | 27     |

Total : 979 places pour 1000 étudiants. Durée : 1 semestre. Période : septembre–janvier
(hémisphère nord) ou février–juin (hémisphère sud). Frais : couverts par l'accord d'échange fictif.

## Étudiants générés

Code : [`src/generator/`](../src/generator). Générateur pseudo-aléatoire **mulberry32** : même seed et
mêmes paramètres = exactement les mêmes étudiants (testé).

| Paramètre        | Valeur                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| Seed             | 42 (seed du jeu de démo) ; `POST /generator/run { seed, count, scenario }`                                            |
| Nombre           | 1000                                                                                                                  |
| GPA              | loi normale, moyenne 3,0, écart-type 0,45, bornée 1,5–4, pas 0,01                                                     |
| Test d'anglais   | 70 % TOEIC, 30 % IELTS                                                                                                |
| TOEIC            | loi normale, moyenne 780 (620 en `WEAK_ENGLISH`), écart-type 110, 300–990, pas 5                                      |
| IELTS            | loi normale, moyenne 6,5 (5,5 en `WEAK_ENGLISH`), écart-type 0,8, 4–9, pas 0,5                                        |
| Vie associative  | loi normale, moyenne 4, écart-type 2,5, bornée 0–10, pas 0,1                                                          |
| Critères ajoutés | uniformes entre les bornes du critère                                                                                 |
| Attractivité     | 0,5–1,5 par destination ; 10 % de destinations « très demandées » ×2 (×10 en `OVERSUBSCRIBED`)                        |
| Ambition         | une destination dont l'étudiant n'atteint pas les seuils est 5 fois moins choisie (`AMBITION_FACTOR = 0,2`)           |
| Vœux             | 5 destinations distinctes, tirées selon attractivité × ambition                                                       |
| Identité         | prénom et nom tirés dans 20 × 20 prénoms et noms courants ; email `etudiantNNNN@ecole.test` (domaine réservé `.test`) |

**Scénarios de tension** : `BALANCED`, `OVERSUBSCRIBED` (destinations surdemandées), `WEAK_ENGLISH`
(cohorte faible en anglais). Effets mesurés dans [algorithms.md](algorithms.md).

**Aucune donnée personnelle réelle** : tous les étudiants sont générés. Ils sont néanmoins traités
comme des données réelles : mots de passe hachés, accès limité à son propre profil, aucune donnée
personnelle dans les logs (en-têtes d'authentification et mots de passe masqués).

## Données produites avec une IA

Les textes rédigés (`description`, `localLife`), la liste des universités, les domaines, les langues
et les titres Wikipédia ont été proposés avec l'assistance d'une IA (voir le README). Chaque fiche est
rattachée à une source réelle (site officiel et Wikipédia). Les coordonnées, photos, licences et coûts
ne viennent **pas** de l'IA : ils sont lus par le script dans les sources citées.

**Vérification humaine restant à faire** : relire `description` et `localLife` de chaque fiche contre
les sources citées, et cocher la colonne « vérifié » du tableau de suivi de l'équipe.
