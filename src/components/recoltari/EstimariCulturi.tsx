'use client'

/** Pe Recoltări (telefon): cât s-a cules din estimare, câte o bară pe cultură. */
import { ProgressBar, kitTextAdaptiv as kitText } from '@/components/kit'
import { useTotalEstimari } from '@/components/parcele/useTotalEstimari'
import { textAcoperire, textProgres, type RecoltareEstimare } from '@/lib/parcele/estimare'
import { cn } from '@/lib/utils'

export function EstimariCulturi({ azi, recoltari }: { azi: string | null; recoltari: readonly RecoltareEstimare[] }) {
  const { culturi } = useTotalEstimari(azi, recoltari)
  if (culturi.length === 0) return null
  return (
    <section aria-label="Cât ai cules din estimare" data-estimare className="space-y-3 rounded-box border border-border bg-surface p-3.5">
      {culturi.map(({ cheie, nume, total }) => (
        <div key={cheie} className="space-y-1.5">
          <p className={cn('text-fg', kitText.secondary)}>
            <span className="font-bold">{nume}:</span> {textProgres(total)}
          </p>
          <ProgressBar value={total.recoltat} max={total.estimat} aria-label={`Recoltat din estimare, ${nume}`} />
          {textAcoperire(total) ? <p className={cn('text-fg-muted', kitText.helper)}>{textAcoperire(total)}</p> : null}
        </div>
      ))}
    </section>
  )
}
