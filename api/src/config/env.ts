import { config } from 'dotenv';
import { z } from 'zod';

config({ quiet: true });

const optionalSecret = z.string().min(8).optional();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** URL complète de la base. Si absente, elle est construite à partir des variables POSTGRES_* */
  DATABASE_URL: z.string().min(1).optional(),
  POSTGRES_USER: z.string().min(1).optional(),
  POSTGRES_PASSWORD: z.string().min(1).optional(),
  POSTGRES_DB: z.string().min(1).optional(),
  DB_HOST: z.string().min(1).default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  /** disable (réseau Docker interne) | require (base hébergée, connexion chiffrée) */
  DB_SSLMODE: z.enum(['disable', 'prefer', 'require', 'verify-full']).optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(24),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  EXPO_PUSH_URL: z.url().default('https://exp.host/--/api/v2/push/send'),
  /** Mots de passe des comptes de démo. Si absents, le seed en génère et les affiche une fois. */
  DEMO_ADMIN_PASSWORD: optionalSecret,
  DEMO_STUDENT_PASSWORD: optionalSecret,
});

type RawEnv = z.infer<typeof envSchema>;
export type Env = Omit<RawEnv, 'DATABASE_URL'> & { DATABASE_URL: string };

/** Construit l'URL PostgreSQL à partir des variables séparées (format du docker-compose) */
export function buildDatabaseUrl(raw: RawEnv): string | null {
  if (raw.DATABASE_URL) {
    return raw.DATABASE_URL;
  }
  if (!raw.POSTGRES_USER || !raw.POSTGRES_PASSWORD || !raw.POSTGRES_DB) {
    return null;
  }
  const user = encodeURIComponent(raw.POSTGRES_USER);
  const password = encodeURIComponent(raw.POSTGRES_PASSWORD);
  const ssl = raw.DB_SSLMODE ? `?sslmode=${raw.DB_SSLMODE}` : '';
  return `postgresql://${user}:${password}@${raw.DB_HOST}:${raw.DB_PORT}/${raw.POSTGRES_DB}${ssl}`;
}

/** Arrête le processus avec un message clair */
function fail(message: string): never {
  console.error(`Variables d'environnement invalides :\n${message}`);
  process.exit(1);
}

/** Lit et valide les variables d'environnement, arrête le serveur si elles sont invalides */
function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    fail(z.prettifyError(parsed.error));
  }
  const databaseUrl = buildDatabaseUrl(parsed.data);
  if (!databaseUrl) {
    fail('✖ DATABASE_URL, ou POSTGRES_USER + POSTGRES_PASSWORD + POSTGRES_DB, est requis');
  }
  // Prisma (client et CLI) lit DATABASE_URL : on la rend disponible même si elle a été construite
  process.env.DATABASE_URL = databaseUrl;
  return { ...parsed.data, DATABASE_URL: databaseUrl };
}

export const env = loadEnv();
export const isProduction = env.NODE_ENV === 'production';
