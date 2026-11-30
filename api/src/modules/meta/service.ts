/** Mention obligatoire, à afficher sur le web et le mobile */
export const DISCLAIMER = 'Projet pédagogique : partenariats fictifs';

/** Informations publiques d'affichage (école fictive, mentions, version de l'API) */
export function getMeta() {
  return {
    disclaimer: DISCLAIMER,
    notices: [
      'Les partenariats avec les universités sont fictifs.',
      'Tous les étudiants sont générés : aucune donnée personnelle réelle.',
      'Photos sous licence libre, créditées. Aucun logo d’université.',
    ],
    school: { name: 'École fictive de mobilité', fictional: true },
    apiVersion: '0.2.0',
  };
}
