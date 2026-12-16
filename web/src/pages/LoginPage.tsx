import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { paths } from '@/app/paths'
import {
  Alert,
  Button,
  ButtonLink,
  Checkbox,
  ErrorSummary,
  TextField,
  type FormErrorEntry,
} from '@/components/ui'
import { loginErrorMessage } from '@/features/auth/loginErrors'
import { roleLabels, type Role } from '@/features/auth/session'
import { useSession } from '@/features/auth/useSession'
import { validationMessages, isBlank } from '@/lib/validation'
import { useApi } from '@/services/api/useApi'

const homeByRole: Readonly<Record<Role, string>> = {
  student: paths.student.root,
  admin: paths.admin.root,
}

function readRedirectTarget(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('from' in state)) return null
  const { from } = state
  // Uniquement des chemins internes à l'application.
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : null
}

function isTargetAllowed(target: string, role: Role): boolean {
  if (target.startsWith(paths.admin.root)) return role === 'admin'
  if (target.startsWith(paths.student.root)) return role === 'student'
  return true
}

const IDENTIFIER_ID = 'login-identifier'
const PASSWORD_ID = 'login-password'
const IDENTIFIER_LABEL = 'Identifiant'
const PASSWORD_LABEL = 'Mot de passe'

/** Mode `http` : aucune connexion simulée, les espaces protégés restent inaccessibles. */
function LoginUnavailable() {
  return (
    <section className="section page-section" aria-labelledby="login-title">
      <div className="container page-section__narrow">
        <span className="eyebrow">Accès aux espaces</span>
        <h1 id="login-title">Connexion</h1>
        <Alert tone="info" title="Connexion bientôt disponible">
          L’authentification sera fournie par l’API (mécanisme en cours de définition avec le pôle
          Backend). D’ici là, les espaces étudiant et administration ne sont pas accessibles.
        </Alert>
        <p className="login-current__actions">
          <ButtonLink to={paths.home} variant="secondary">
            Revenir à l’accueil
          </ButtonLink>
          <ButtonLink to={paths.help} variant="ghost">
            Consulter l’aide
          </ButtonLink>
        </p>
      </div>
    </section>
  )
}

export function LoginPage() {
  const { loginAvailable } = useSession()
  return loginAvailable ? <CredentialsLogin /> : <LoginUnavailable />
}

/** Comptes fictifs affichés en mode mock uniquement (fournis par l'API mock). */
function DemoAccounts() {
  const accounts = useApi().demo?.accounts ?? []
  if (accounts.length === 0) return null
  return (
    <section className="login-demo" aria-labelledby="login-demo-title">
      <h2 id="login-demo-title" className="login-demo__title">
        Comptes de démonstration
      </h2>
      <ul className="login-demo__list">
        {accounts.map((account) => (
          <li key={account.identifier}>
            <strong>{account.label}</strong> : identifiant <code>{account.identifier}</code>, mot de
            passe <code>{account.password}</code>
          </li>
        ))}
      </ul>
    </section>
  )
}

type FieldErrors = Partial<Record<'identifier' | 'password', string>>

function CredentialsLogin() {
  const { demoEnabled, session, expired, signIn, signOut } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const noticeId = useId()
  const redirectTarget = readRedirectTarget(location.state)

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [summary, setSummary] = useState<readonly FormErrorEntry[]>([])
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // « Se déconnecter » disparaît avec la session : le focus passe au formulaire qui le remplace.
  const focusFormAfterSignOut = useRef(false)
  useEffect(() => {
    if (!session && focusFormAfterSignOut.current) {
      focusFormAfterSignOut.current = false
      document.getElementById(IDENTIFIER_ID)?.focus()
    }
  }, [session])

  function handleSignOut() {
    focusFormAfterSignOut.current = true
    void signOut()
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {}
    if (isBlank(identifier)) errors.identifier = validationMessages.required(IDENTIFIER_LABEL)
    if (password.length === 0) errors.password = validationMessages.required(PASSWORD_LABEL)
    return errors
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return
    const errors = validate()
    setFieldErrors(errors)
    setSubmitError(null)
    const entries: FormErrorEntry[] = []
    if (errors.identifier) entries.push({ fieldId: IDENTIFIER_ID, message: errors.identifier })
    if (errors.password) entries.push({ fieldId: PASSWORD_ID, message: errors.password })
    setSummary(entries)
    if (entries.length > 0) return

    setIsSubmitting(true)
    try {
      const opened = await signIn({ identifier: identifier.trim(), password })
      const target =
        redirectTarget && isTargetAllowed(redirectTarget, opened.role)
          ? redirectTarget
          : homeByRole[opened.role]
      await navigate(target, { replace: true })
    } catch (error) {
      // Message générique : ne révèle pas si l'identifiant existe.
      setSubmitError(loginErrorMessage(error))
      setPassword('')
      setIsSubmitting(false)
      document.getElementById(PASSWORD_ID)?.focus()
    }
  }

  return (
    <section className="section page-section" aria-labelledby="login-title">
      <div className="container page-section__narrow">
        <span className="eyebrow">Accès aux espaces</span>
        <h1 id="login-title">{demoEnabled ? 'Connexion de démonstration' : 'Connexion'}</h1>

        {demoEnabled ? (
          <div id={noticeId} className="login-notice">
            <Alert tone="warning" title="Aucune authentification réelle">
              Les comptes ci-dessous sont fictifs et servent uniquement à parcourir les interfaces
              pendant le développement. L’authentification et le contrôle des droits seront assurés
              par l’API (mécanisme à valider avec le pôle Backend).
            </Alert>
            <DemoAccounts />
          </div>
        ) : null}

        {expired && !session ? (
          <Alert tone="warning" title="Session expirée" live>
            Votre session a expiré. Reconnectez-vous pour continuer.
          </Alert>
        ) : null}

        {redirectTarget && !session ? (
          <Alert tone="info" live>
            Connectez-vous avec un profil autorisé pour accéder à cette page.
          </Alert>
        ) : null}

        {session ? (
          <div className="login-current">
            <p>
              Session active : <strong>{session.displayName}</strong> ({roleLabels[session.role]}).
            </p>
            <p className="login-current__actions">
              <ButtonLink to={homeByRole[session.role]}>Ouvrir mon espace</ButtonLink>
              <Button variant="secondary" onClick={handleSignOut}>
                Se déconnecter
              </Button>
            </p>
          </div>
        ) : (
          <form
            className="login-form"
            onSubmit={handleSubmit}
            aria-describedby={demoEnabled ? noticeId : undefined}
            noValidate
          >
            <ErrorSummary errors={summary} />
            {submitError ? (
              <Alert tone="danger" title="Connexion refusée" live>
                {submitError}
              </Alert>
            ) : null}
            <TextField
              id={IDENTIFIER_ID}
              label={IDENTIFIER_LABEL}
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={identifier}
              error={fieldErrors.identifier}
              onChange={(event) => setIdentifier(event.target.value)}
            />
            <TextField
              id={PASSWORD_ID}
              label={PASSWORD_LABEL}
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              error={fieldErrors.password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <Checkbox
              label="Afficher le mot de passe"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
            />
            <Button type="submit" isLoading={isSubmitting} loadingLabel="Connexion en cours…">
              Se connecter
            </Button>
          </form>
        )}
      </div>
    </section>
  )
}
