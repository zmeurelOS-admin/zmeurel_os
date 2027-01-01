'use client'

import Link from '@/components/app/LinkLaCerere'

import { Button, CasetaFisa, PastilaStare, dText } from '@/components/kit'
import { cn } from '@/lib/utils'

export interface RandCulesAnaliza {
  detaliu: string
  tone: 'success' | 'danger' | 'warning' | 'info' | 'neutral'
  stare: string
}

/**
 * „Culesul și analiza” pe fișa de desktop a parcelei (promptul 39, §1): aceleași două rânduri ca pe telefon (data
 * culesului cu „Schimbă”, analiza sezonului), într-o casetă compactă. Logica rămâne în `CulesSiAnalizaParcela`.
 */
export function CulesSiAnalizaDesktop({
  cules,
  onSchimbaCules,
  analiza,
  hrefAnaliza,
  neconforma,
}: {
  cules: { titlu: string; detaliu: string }
  onSchimbaCules?: () => void
  /** `null` = analizele nu sunt încă în baza de date. */
  analiza: RandCulesAnaliza | null
  hrefAnaliza: string
  neconforma: boolean
}) {
  return (
    <CasetaFisa titlu="Culesul și analiza" padding={false} className={neconforma ? 'border-danger' : undefined}>
      {neconforma ? (
        <p className={cn('border-b border-border bg-danger-bg px-3 py-1.5 font-semibold text-danger-text', dText.secundar)}>
          Analiza din sezon e neconformă: nu culege și nu vinde din parcelă până nu vorbești cu laboratorul.
        </p>
      ) : null}
      <dl className={cn('divide-y divide-border', dText.baza)}>
        <div className="flex min-h-d-control items-center gap-2 px-3 py-1">
          <dt className="w-24 shrink-0 text-fg-subtle">Culesul</dt>
          <dd className="flex min-w-0 flex-1 items-center gap-2">
            <span className="min-w-0 flex-1 break-words">
              <span className="font-semibold">{cules.titlu}</span>
              <span className="text-fg-muted"> · {cules.detaliu}</span>
            </span>
            {onSchimbaCules ? (
              <Button type="button" variant="quiet" size="d" onClick={onSchimbaCules} aria-label="Schimbă data culesului">
                Schimbă
              </Button>
            ) : null}
          </dd>
        </div>
        {analiza ? (
          <div className="flex min-h-d-control items-center gap-2 px-3 py-1">
            <dt className="w-24 shrink-0 text-fg-subtle">Analiza</dt>
            <dd className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
              <PastilaStare tone={analiza.tone}>{analiza.stare}</PastilaStare>
              <Link href={hrefAnaliza} className="min-w-0 flex-1 break-words text-primary underline-offset-2 hover:underline">
                {analiza.detaliu}
              </Link>
            </dd>
          </div>
        ) : null}
      </dl>
    </CasetaFisa>
  )
}
