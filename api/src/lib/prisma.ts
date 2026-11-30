import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

/** Client Prisma unique pour toute l'application */
export const prisma = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
