import { ErrorState, LoadingState } from '@/components/ui'
import { fetchAllUniversities } from '@/features/wishes/fetchAllUniversities'
import { orderedUniversityIds } from '@/features/wishes/rules'
import { WishEditor } from '@/features/wishes/WishEditor'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { useApi } from '@/services/api/useApi'

export function WishesPage() {
  const api = useApi()
  const resource = useAsyncResource(
    async (signal) => {
      const [status, wishes, universities] = await Promise.all([
        api.wishes.getStatus({ signal }),
        api.wishes.listMine({ signal }),
        fetchAllUniversities(api, signal),
      ])
      return { status, savedIds: orderedUniversityIds(wishes), universities }
    },
    [api.mode],
  )

  return (
    <section className="section page-section" aria-labelledby="page-title">
      <div className="container">
        <span className="eyebrow">Espace étudiant</span>
        <h1 id="page-title">Mes vœux</h1>
        <p className="page-section__lead">
          Classez jusqu’à cinq destinations par ordre de préférence (1 = premier choix). Un
          brouillon incomplet peut être enregistré ; la validation finale exige exactement cinq
          vœux, sans doublon.
        </p>

        {resource.status === 'loading' ? (
          <LoadingState label="Chargement de vos vœux…" />
        ) : resource.status === 'error' ? (
          <ErrorState message={resource.error} onRetry={resource.retry} />
        ) : (
          <WishEditor
            initialStatus={resource.data.status}
            initialSavedIds={resource.data.savedIds}
            universities={resource.data.universities}
          />
        )}
      </div>
    </section>
  )
}
