import type { Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      /** Renseigné par le middleware `authenticate` */
      auth?: {
        sessionId: string;
        userId: string;
        role: Role;
        studentId: string | null;
      };
    }
  }
}

export {};
