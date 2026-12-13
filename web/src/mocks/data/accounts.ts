import type { AuthUser } from '@/types/domain'
import { MOCK_CURRENT_STUDENT_ID } from './fixtures'

/**
 * Comptes de DÉMONSTRATION du mode mock (personnes fictives). Ces identifiants ne donnent accès
 * à aucun service réel et sont exclus du bundle de production (`npm run check:bundle`).
 */
export type MockAccount = Readonly<{
  label: string
  identifier: string
  password: string
  user: Omit<AuthUser, 'sessionExpiresAt'>
}>

export const mockAccounts: readonly MockAccount[] = [
  {
    label: 'Étudiant',
    identifier: 'etudiant.demo',
    password: 'demo-etudiant-2026',
    user: { id: MOCK_CURRENT_STUDENT_ID, role: 'student', displayName: 'Camille Exemple (fictif)' },
  },
  {
    label: 'Administration',
    identifier: 'admin.demo',
    password: 'demo-admin-2026',
    user: { id: 'adm-demo-01', role: 'admin', displayName: 'Gestionnaire de démonstration' },
  },
]
