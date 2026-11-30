import { resolveDemoPassword } from '../src/lib/demoPasswords';
import { hashPassword } from '../src/lib/password';
import { logger } from '../src/lib/logger';
import { prisma } from '../src/lib/prisma';
import { createRuleset } from '../src/modules/rulesets/service';
import { universityBodySchema } from '../src/modules/universities/schemas';
import { createUniversity } from '../src/modules/universities/service';
import { regenerateStudents } from '../src/modules/generator/service';
import universities from './data/universities.json';

export const ADMIN_EMAIL = 'admin@ecole.test';
const DEMO_SEED = 42;

/** Le seed a-t-il déjà tourné ? (permet de le relancer à chaque démarrage sans doublons) */
async function isAlreadySeeded(): Promise<boolean> {
  return (await prisma.user.count({ where: { email: ADMIN_EMAIL } })) > 0;
}

/** Critères de base, toujours présents */
async function seedBuiltinCriteria(): Promise<void> {
  await prisma.criterion.createMany({
    data: [
      { key: 'gpa', label: 'GPA', source: 'BUILTIN', min: 0, max: 4 },
      { key: 'english', label: 'Anglais (équivalent TOEIC)', source: 'BUILTIN', min: 0, max: 990 },
      { key: 'associative', label: 'Vie associative', source: 'BUILTIN', min: 0, max: 10 },
    ],
  });
}

/** Universités du fichier de données (validées comme si elles venaient de l'API) */
async function seedUniversities(): Promise<void> {
  for (const raw of universities) {
    await createUniversity(universityBodySchema.parse(raw));
  }
}

async function seedAdmin(): Promise<void> {
  const passwordHash = await hashPassword(resolveDemoPassword('admin'));
  await prisma.user.create({ data: { email: ADMIN_EMAIL, passwordHash, role: 'ADMIN' } });
}

/** Configuration v1 : GPA 60 %, anglais 30 %, vie associative 10 % */
async function seedDefaultRuleset(): Promise<void> {
  await createRuleset({
    name: 'Jeu de règles par défaut',
    rules: {
      criteria: [
        { key: 'gpa', weight: 0.6 },
        { key: 'english', weight: 0.3, threshold: 400 },
        { key: 'associative', weight: 0.1 },
      ],
      bonuses: [{ key: 'associative', atLeast: 8, points: 0.02 }],
      tieBreak: ['gpa', 'english'],
    },
  });
}

async function main(): Promise<void> {
  if (await isAlreadySeeded()) {
    logger.info('Données de démo déjà présentes, seed ignoré');
    return;
  }
  await seedBuiltinCriteria();
  await seedUniversities();
  await seedAdmin();
  await seedDefaultRuleset();
  const { count } = await regenerateStudents({
    seed: DEMO_SEED,
    count: 1000,
    scenario: 'BALANCED',
  });
  logger.info(`Seed terminé : ${universities.length} universités, ${count} étudiants`);
}

main()
  .catch((error: unknown) => {
    logger.error({ err: error }, 'Échec du seed');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
