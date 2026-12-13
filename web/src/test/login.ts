import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

/** Comptes fictifs du mode mock (src/mocks/data/accounts.ts). */
export const demoCredentials = {
  student: { identifier: 'etudiant.demo', password: 'demo-etudiant-2026' },
  admin: { identifier: 'admin.demo', password: 'demo-admin-2026' },
} as const

/** Remplit et soumet le formulaire de connexion (la page de connexion doit être affichée). */
export async function submitLogin(
  user: UserEvent,
  { identifier, password }: Readonly<{ identifier: string; password: string }>,
) {
  const identifierField = await screen.findByRole('textbox', { name: /Identifiant/ })
  await user.clear(identifierField)
  if (identifier) await user.type(identifierField, identifier)
  const passwordField = screen.getByLabelText(/^Mot de passe/)
  await user.clear(passwordField)
  if (password) await user.type(passwordField, password)
  await user.click(screen.getByRole('button', { name: 'Se connecter' }))
}
