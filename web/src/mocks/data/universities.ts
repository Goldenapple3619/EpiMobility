import type {
  CefrLevel,
  Continent,
  CostOfLivingLevel,
  StayDuration,
  University,
} from '@/types/domain'

/**
 * DONNÉES DE TEST — 100 destinations ENTIÈREMENT FICTIVES (noms, villes, descriptions, places,
 * budgets, coordonnées). Les pays sont réels uniquement pour illustrer les filtres et la carte ;
 * les coordonnées sont approximatives et ne désignent aucun campus. Ce jeu n'est PAS le
 * catalogue réel définitif : toute donnée réelle devra indiquer ses sources (`sources`).
 *
 * Génération déterministe (même résultat à chaque exécution). Des champs sont volontairement
 * absents ou invalides pour tester l'interface :
 * - niveau d'anglais absent (rang multiple de 9), coût de la vie absent (multiple de 11),
 *   coordonnées absentes (multiple de 13), description vide (multiple de 17) ;
 * - coordonnées hors limites : `uni-fictive-50` (latitude 95) et `uni-fictive-77` (longitude 200).
 */

type CountrySeed = Readonly<{
  code: string
  name: string
  continent: Continent
  lat: number
  lng: number
  languages: readonly string[]
  cost: CostOfLivingLevel
}>

const countries: readonly CountrySeed[] = [
  {
    code: 'CA',
    name: 'Canada',
    continent: 'north-america',
    lat: 46,
    lng: -75,
    languages: ['fr', 'en'],
    cost: 'high',
  },
  {
    code: 'US',
    name: 'États-Unis',
    continent: 'north-america',
    lat: 39,
    lng: -96,
    languages: ['en'],
    cost: 'high',
  },
  {
    code: 'MX',
    name: 'Mexique',
    continent: 'north-america',
    lat: 21,
    lng: -101,
    languages: ['es'],
    cost: 'low',
  },
  {
    code: 'BR',
    name: 'Brésil',
    continent: 'south-america',
    lat: -15,
    lng: -48,
    languages: ['pt'],
    cost: 'low',
  },
  {
    code: 'AR',
    name: 'Argentine',
    continent: 'south-america',
    lat: -34,
    lng: -62,
    languages: ['es'],
    cost: 'low',
  },
  {
    code: 'CL',
    name: 'Chili',
    continent: 'south-america',
    lat: -33,
    lng: -71,
    languages: ['es'],
    cost: 'moderate',
  },
  {
    code: 'NO',
    name: 'Norvège',
    continent: 'europe',
    lat: 61,
    lng: 9,
    languages: ['no', 'en'],
    cost: 'high',
  },
  {
    code: 'ES',
    name: 'Espagne',
    continent: 'europe',
    lat: 40,
    lng: -3.5,
    languages: ['es', 'en'],
    cost: 'moderate',
  },
  {
    code: 'DE',
    name: 'Allemagne',
    continent: 'europe',
    lat: 51,
    lng: 10,
    languages: ['de', 'en'],
    cost: 'moderate',
  },
  {
    code: 'IE',
    name: 'Irlande',
    continent: 'europe',
    lat: 53,
    lng: -8,
    languages: ['en'],
    cost: 'high',
  },
  {
    code: 'IT',
    name: 'Italie',
    continent: 'europe',
    lat: 43,
    lng: 12,
    languages: ['it', 'en'],
    cost: 'moderate',
  },
  {
    code: 'PT',
    name: 'Portugal',
    continent: 'europe',
    lat: 39.5,
    lng: -8,
    languages: ['pt', 'en'],
    cost: 'low',
  },
  {
    code: 'PL',
    name: 'Pologne',
    continent: 'europe',
    lat: 52,
    lng: 19,
    languages: ['pl', 'en'],
    cost: 'low',
  },
  {
    code: 'SE',
    name: 'Suède',
    continent: 'europe',
    lat: 60,
    lng: 16,
    languages: ['sv', 'en'],
    cost: 'high',
  },
  {
    code: 'NL',
    name: 'Pays-Bas',
    continent: 'europe',
    lat: 52,
    lng: 5.5,
    languages: ['nl', 'en'],
    cost: 'high',
  },
  {
    code: 'FI',
    name: 'Finlande',
    continent: 'europe',
    lat: 62,
    lng: 25,
    languages: ['fi', 'en'],
    cost: 'moderate',
  },
  {
    code: 'JP',
    name: 'Japon',
    continent: 'asia',
    lat: 36,
    lng: 138,
    languages: ['ja', 'en'],
    cost: 'moderate',
  },
  {
    code: 'KR',
    name: 'Corée du Sud',
    continent: 'asia',
    lat: 36.5,
    lng: 127.8,
    languages: ['ko', 'en'],
    cost: 'moderate',
  },
  {
    code: 'IN',
    name: 'Inde',
    continent: 'asia',
    lat: 21,
    lng: 78,
    languages: ['en', 'hi'],
    cost: 'low',
  },
  {
    code: 'SG',
    name: 'Singapour',
    continent: 'asia',
    lat: 1.35,
    lng: 103.8,
    languages: ['en'],
    cost: 'high',
  },
  {
    code: 'VN',
    name: 'Viêt Nam',
    continent: 'asia',
    lat: 16,
    lng: 107,
    languages: ['vi', 'en'],
    cost: 'low',
  },
  {
    code: 'MA',
    name: 'Maroc',
    continent: 'africa',
    lat: 32,
    lng: -6,
    languages: ['fr', 'ar'],
    cost: 'low',
  },
  {
    code: 'SN',
    name: 'Sénégal',
    continent: 'africa',
    lat: 14.5,
    lng: -14.5,
    languages: ['fr'],
    cost: 'low',
  },
  {
    code: 'ZA',
    name: 'Afrique du Sud',
    continent: 'africa',
    lat: -29,
    lng: 25,
    languages: ['en'],
    cost: 'moderate',
  },
  {
    code: 'KE',
    name: 'Kenya',
    continent: 'africa',
    lat: 0,
    lng: 37.9,
    languages: ['en', 'sw'],
    cost: 'low',
  },
  {
    code: 'AU',
    name: 'Australie',
    continent: 'oceania',
    lat: -27,
    lng: 134,
    languages: ['en'],
    cost: 'high',
  },
  {
    code: 'NZ',
    name: 'Nouvelle-Zélande',
    continent: 'oceania',
    lat: -41,
    lng: 174,
    languages: ['en'],
    cost: 'high',
  },
]

const disciplinesPool = [
  'Génie logiciel',
  'Systèmes embarqués',
  'Intelligence artificielle',
  'Cybersécurité',
  'Réseaux',
  'Science des données',
  'Robotique',
  'Énergie',
  'Calcul scientifique',
  'Interaction humain-machine',
  'Génie civil',
  'Management de projet',
] as const

const syllablesA = [
  'Val',
  'Nor',
  'Lis',
  'Aur',
  'Mir',
  'Bel',
  'Cor',
  'Ost',
  'Ther',
  'Sol',
  'Bri',
  'Lun',
  'Dor',
  'Esk',
  'Fal',
]
const syllablesB = [
  'mont',
  'haven',
  'andre',
  'burg',
  'ande',
  'cour',
  'vale',
  'mere',
  'ys',
  'stad',
  'erne',
  'ora',
  'ival',
  'en',
  'ac',
]
const prefixes = [
  'Université fictive de',
  'Institut fictif de',
  'École polytechnique fictive de',
  'École fictive des sciences de',
]
const levels: readonly CefrLevel[] = ['B1', 'B2', 'B2', 'C1']
const budgets: Readonly<Record<CostOfLivingLevel, { min: number; max: number }>> = {
  low: { min: 450, max: 750 },
  moderate: { min: 750, max: 1150 },
  high: { min: 1150, max: 1800 },
}

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
function seededRandom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)]
}

function fictionalId(rank: number) {
  return `uni-fictive-${String(rank).padStart(2, '0')}`
}

type Base = Readonly<{
  name: string
  city: string
  country: CountrySeed
  seats: number
  description: string
  disciplines: readonly string[]
}>

/** Sept destinations historiques du mode mock, conservées avec leurs identifiants. */
const legacy: readonly Base[] = [
  {
    name: 'Université fictive de Valmont',
    city: 'Valmont (ville fictive)',
    country: countries[0],
    seats: 6,
    description: 'Destination de démonstration orientée génie logiciel et systèmes embarqués.',
    disciplines: ['Génie logiciel', 'Systèmes embarqués'],
  },
  {
    name: 'Institut fictif de Norhaven',
    city: 'Norhaven (ville fictive)',
    country: countries[6],
    seats: 3,
    description: 'Destination de démonstration orientée énergie et données.',
    disciplines: ['Énergie', 'Science des données'],
  },
  {
    name: 'École polytechnique fictive de Lisandre',
    city: 'Lisandre (ville fictive)',
    country: countries[7],
    seats: 4,
    description: 'Destination de démonstration orientée réseaux et cybersécurité.',
    disciplines: ['Réseaux', 'Cybersécurité'],
  },
  {
    name: 'Université fictive d’Aurelburg',
    city: 'Aurelburg (ville fictive)',
    country: countries[8],
    seats: 5,
    description: 'Destination de démonstration orientée robotique.',
    disciplines: ['Robotique'],
  },
  {
    name: 'Institut technologique fictif de Kaïra',
    city: 'Kaïra (ville fictive)',
    country: countries[16],
    seats: 2,
    description: 'Destination de démonstration orientée interaction humain-machine.',
    disciplines: ['Interaction humain-machine'],
  },
  {
    name: 'Université fictive de Port-Ambre',
    city: 'Port-Ambre (ville fictive)',
    country: countries[9],
    seats: 4,
    description: 'Destination de démonstration orientée intelligence artificielle.',
    disciplines: ['Intelligence artificielle'],
  },
  {
    name: 'École fictive des sciences de Mirande',
    city: 'Mirande-sur-Lac (ville fictive)',
    country: countries[10],
    seats: 3,
    description: 'Destination de démonstration orientée calcul scientifique.',
    disciplines: ['Calcul scientifique'],
  },
]

function generatedBase(rank: number, random: () => number): Base {
  const country = countries[(rank * 7) % countries.length]
  const place = `${pick(syllablesA, random)}${pick(syllablesB, random)}`
  const disciplines = [...new Set([pick(disciplinesPool, random), pick(disciplinesPool, random)])]
  return {
    name: `${pick(prefixes, random)} ${place} (${rank})`,
    city: `${place} (ville fictive)`,
    country,
    seats: 1 + Math.floor(random() * 8),
    description: `Destination de test générée automatiquement, orientée ${disciplines.join(' et ').toLocaleLowerCase('fr')}.`,
    disciplines,
  }
}

function build(rank: number, base: Base, random: () => number): University {
  const { country } = base
  const missingEnglish = rank % 9 === 0
  const missingCost = rank % 11 === 0
  const missingCoordinates = rank % 13 === 0
  let coordinates: University['coordinates'] = missingCoordinates
    ? null
    : {
        latitude: Math.round((country.lat + (random() - 0.5) * 4) * 100) / 100,
        longitude: Math.round((country.lng + (random() - 0.5) * 6) * 100) / 100,
      }
  if (rank === 50) coordinates = { latitude: 95, longitude: 10 }
  if (rank === 77) coordinates = { latitude: 10, longitude: 200 }
  const durations: readonly StayDuration[] = rank % 3 === 0 ? ['year'] : ['semester', 'year']

  return {
    id: fictionalId(rank),
    name: base.name,
    city: base.city,
    countryCode: country.code,
    countryName: country.name,
    teachingLanguages: country.languages,
    seats: base.seats,
    description: rank % 17 === 0 ? '' : base.description,
    isFictional: true,
    sourceUrl: null,
    continent: country.continent,
    englishLevel: missingEnglish ? null : pick(levels, random),
    costOfLiving: missingCost ? null : country.cost,
    monthlyBudgetEur: missingCost ? null : budgets[country.cost],
    coordinates,
    disciplines: base.disciplines,
    admissionRequirements:
      rank % 5 === 0
        ? null
        : 'Données de test : 3ᵉ année validée, moyenne générale d’au moins 12/20 (critère fictif).',
    durations,
    tuitionFees:
      rank % 4 === 0 ? null : 'Exonération dans le cadre de l’accord d’échange (fictif).',
    image: null,
    sources: [],
  }
}

function generate(): readonly University[] {
  const random = seededRandom(2026)
  const result: University[] = []
  for (let rank = 1; rank <= 100; rank += 1) {
    const base = rank <= legacy.length ? legacy[rank - 1] : generatedBase(rank, random)
    result.push(build(rank, base, random))
  }
  return result
}

export const mockUniversities: readonly University[] = generate()
