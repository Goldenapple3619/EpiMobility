/** Exemples affichés dans la documentation OpenAPI (données fictives) */

const UNIVERSITY_ID = '3f1c2a8e-5b7d-4e1a-9c3b-2d6f8a0e4b71';
const STUDENT_ID = '9a4e7c21-0d3b-4f6a-8e2c-5b1d7f3a9c60';
const RULESET_ID = 'c2d8e4f1-7a3b-4c9e-b1d5-6f0a2e8c4b39';
const SIMULATION_ID = '5e9b1d3f-2c7a-4e8b-a6d0-1f4c8e2b7a95';

export const EXAMPLES = {
  loginBody: { email: 'etudiant0001@ecole.test', password: '••••••••', client: 'mobile' },
  loginResponse: {
    user: { id: 'f0e1…', email: 'etudiant0001@ecole.test', role: 'STUDENT', studentId: STUDENT_ID },
    token: 'Hk3…(uniquement si client = mobile, sinon cookie sid)',
  },
  meta: {
    disclaimer: 'Projet pédagogique : partenariats fictifs',
    notices: ['Les partenariats avec les universités sont fictifs.'],
    school: { name: 'École fictive de mobilité', fictional: true },
    apiVersion: '0.2.0',
  },
  universityList: {
    items: [
      {
        id: UNIVERSITY_ID,
        name: 'Technical University of Munich',
        city: 'Munich',
        country: 'Allemagne',
        continent: 'EUROPE',
        latitude: 48.14806,
        longitude: 11.56806,
        teachingLanguage: 'Allemand, anglais',
        monthlyCost: 1020,
        seats: 5,
        minGpa: 3.7,
        minEnglish: 895,
      },
    ],
    page: 1,
    pageSize: 20,
    total: 1,
  },
  universityBody: {
    slug: 'technical-university-of-munich',
    name: 'Technical University of Munich',
    city: 'Munich',
    country: 'Allemagne',
    continent: 'EUROPE',
    latitude: 48.14806,
    longitude: 11.56806,
    description: 'Université technique publique de Munich…',
    fields: ['Informatique', 'Ingénierie'],
    teachingLanguage: 'Allemand, anglais',
    localLife: 'Capitale de la Bavière…',
    housingCost: 540,
    foodCost: 290,
    transportCost: 40,
    monthlyCost: 1020,
    seats: 5,
    minGpa: 3.7,
    minEnglish: 895,
    duration: '1 semestre',
    period: 'Septembre – janvier',
    fees: "Frais de scolarité couverts par l'accord d'échange (fictif)",
    sources: [
      {
        label: 'Wikipédia : Technical University of Munich',
        url: 'https://en.wikipedia.org/wiki/Technical_University_of_Munich',
        covers: ['identity', 'description'],
      },
    ],
    photos: [
      {
        kind: 'CITY',
        url: 'https://upload.wikimedia.org/…/Frauenkirche_and_Neues_Rathaus_Munich_March_2013.JPG',
        author: 'Martin Falbisoner',
        license: 'CC BY-SA 3.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
        sourceUrl:
          'https://commons.wikimedia.org/wiki/File:Frauenkirche_and_Neues_Rathaus_Munich_March_2013.JPG',
        alt: 'Vue de Munich',
      },
    ],
  },
  wishesBody: { universityIds: [UNIVERSITY_ID, '…', '…', '…', '…'] },
  assignment: {
    universityId: UNIVERSITY_ID,
    wishRank: 2,
    score: 0.7421,
    explanation: {
      status: 'ASSIGNED',
      obtainedRank: 2,
      score: 0.7421,
      rejectedWishes: [{ universityId: '…', rank: 1, reason: 'FULL', lowestAdmittedScore: 0.8115 }],
    },
  },
  deviceBody: { token: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]', platform: 'ANDROID' },
  attributesBody: { absences: 4, projetPerso: 12 },
  generatorBody: { seed: 42, count: 1000, scenario: 'OVERSUBSCRIBED' },
  criterionBody: { key: 'absences', label: 'Absences', min: 0, max: 30 },
  criterionUpdate: { label: 'Absences (demi-journées)', max: 40 },
  rulesetBody: {
    name: 'Priorité au GPA',
    rules: {
      criteria: [
        { key: 'gpa', weight: 0.6 },
        { key: 'english', weight: 0.3, threshold: 400 },
        { key: 'associative', weight: 0.1 },
      ],
      bonuses: [{ key: 'associative', atLeast: 8, points: 0.02 }],
      tieBreak: ['gpa', 'english'],
    },
  },
  simulationBody: { rulesetId: RULESET_ID, algorithm: 'GALE_SHAPLEY' },
  whatIfBody: {
    a: { rulesetId: RULESET_ID, algorithm: 'GALE_SHAPLEY' },
    b: { rulesetId: RULESET_ID, algorithm: 'BOSTON' },
  },
  simulation: {
    id: SIMULATION_ID,
    algorithm: 'GALE_SHAPLEY',
    rulesetId: RULESET_ID,
    metrics: {
      studentCount: 1000,
      assignedCount: 764,
      firstWishRate: 0.512,
      unassignedRate: 0.236,
      averageRank: 1.6361,
      blockingPairs: 0,
      stable: true,
    },
    durationMs: 0.6,
    published: false,
  },
  compare: {
    a: { id: SIMULATION_ID, algorithm: 'GALE_SHAPLEY' },
    b: { id: '…', algorithm: 'BOSTON' },
    changedStudents: 212,
    deltas: {
      firstWishRate: 0.069,
      unassignedRate: 0.004,
      averageRank: -0.1993,
      blockingPairs: 167,
    },
  },
  replay: { replay: { id: '…', replayOfId: SIMULATION_ID }, identical: true },
  validationError: {
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Données invalides',
      details: [{ field: 'universityIds', message: 'Il faut exactement 5 vœux' }],
    },
  },
  unauthorized: { error: { code: 'UNAUTHORIZED', message: 'Authentification requise' } },
  forbidden: { error: { code: 'FORBIDDEN', message: 'Accès refusé' } },
  notFound: { error: { code: 'UNIVERSITY_NOT_FOUND', message: 'Université introuvable' } },
  tooManyRequests: {
    error: { code: 'TOO_MANY_REQUESTS', message: 'Trop de requêtes, réessayez plus tard' },
  },
} as const;
