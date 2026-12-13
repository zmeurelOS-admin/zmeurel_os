'use client'

/** Pe Recoltări (desktop), deasupra listei zilelor: cât s-a cules din estimare, pe cultură, compact. */
import { dText, progressPercent } from '@/components/kit'
import { useTotalEstimari } from '@/components/parcele/useTotalEstimari'
import { textAcoperire, textProgres, type RecoltareEstimare } from '@/lib/parcele/estimare'
import { cn } from '@/lib/utils'

export function EstimariCulturiDesktop({ azi, recoltari }: { azi: string | null; recoltari: readonly RecoltareEstimare[] }) {
  const { culturi } = useTotalEstimari(azi, recoltari)
  if (culturi.length === 0) return null
  return (
    <section aria-label="Cât ai cules din estimare" data-estimare className="space-y-2 border-b border-border px-3 py-2">
      {culturi.map(({ cheie, nume, total }) => (
        <div key={cheie} className={cn('space-y-1 text-fg', dText.secundar)}>
          <p className="break-words">
            <span className="font-semibold">{nume}:</span> {textProgres(total)}
            {textAcoperire(total) ? <span className="text-fg-muted"> · {textAcoperire(total)}</span> : null}
          </p>
          <div
            role="progressbar"
            aria-label={`Recoltat din estimare, ${nume}`}
            aria-valuemin={0}
            aria-valuemax={total.estimat}
            aria-valuenow={Math.min(total.recoltat, total.estimat)}
            className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${progressPercent(total.recoltat, total.estimat)}%` }} />
          </div>
        </div>
      ))}
    </section>
  )
}
