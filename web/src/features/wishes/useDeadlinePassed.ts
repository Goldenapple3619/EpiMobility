import { useEffect, useState } from 'react'

/** Délai maximal accepté par `setTimeout` (≈ 24,8 jours) : au-delà, le minuteur est réarmé. */
const MAX_TIMER_MS = 2_147_483_647

/**
 * Vrai lorsque la date limite est atteinte. Un minuteur armé sur l'échéance met à jour l'horloge
 * de référence : l'interface bascule d'elle-même si la campagne expire pendant l'utilisation
 * (sans scrutation périodique). `null` ou date illisible : aucune date limite connue.
 * Le serveur reste l'autorité (409 `DEADLINE_PASSED`).
 */
export function useDeadlinePassed(deadline: string | null, now: () => number = Date.now): boolean {
  const deadlineMs = deadline === null ? Number.NaN : Date.parse(deadline)
  const [clock, setClock] = useState(() => now())

  useEffect(() => {
    if (!Number.isFinite(deadlineMs)) return
    let timer: ReturnType<typeof setTimeout>
    function waitForDeadline() {
      const remaining = deadlineMs - now()
      if (remaining <= 0) {
        setClock(now())
        return
      }
      timer = setTimeout(waitForDeadline, Math.min(remaining, MAX_TIMER_MS))
    }
    timer = setTimeout(waitForDeadline, 0)
    return () => clearTimeout(timer)
  }, [deadlineMs, now])

  return Number.isFinite(deadlineMs) && deadlineMs <= clock
}
