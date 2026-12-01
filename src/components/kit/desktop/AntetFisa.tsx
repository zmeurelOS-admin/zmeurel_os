'use client'

import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

import { CasetaFisa } from './Elemente'
import { dText } from './text'

export interface AntetFisaProps {
  /** Numele elementului (clientul comenzii, parcela). */
  titlu: ReactNode
  /** Contextul mic (ex. „comandată 17 nov. · WhatsApp”). */
  context?: ReactNode
  /** Starea, lângă titlu (o `PastilaStare`). */
  stare?: ReactNode
  /** Acțiunile fișei (`ActiuniFisa`). */
  actiuni?: ReactNode
  className?: string
}

/**
 * Capul fișei din dreapta (promptul 37, §2): pe o linie — titlul (20 px, `h2`), starea, contextul mic, apoi
 * acțiunile. Când nu încap (fișă îngustă, sub 1280 px), acțiunile trec sub titlu, tot pe un rând.
 */
export function AntetFisa({ titlu, context, stare, actiuni, className }: AntetFisaProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-2.5 gap-y-2', className)} data-antet-fisa="">
      <h2 className={cn('min-w-0 break-words font-bold text-fg', dText.fisa)}>{titlu}</h2>
      {stare}
      {context ? <span className={cn('min-w-0 text-fg-subtle', dText.baza)}>{context}</span> : null}
      {actiuni ? <div className="ml-auto flex min-w-0 items-center gap-1.5">{actiuni}</div> : null}
    </div>
  )
}

/**
 * Secțiunea fișei de desktop. Din promptul 37 e o `CasetaFisa` (titlu mic, bordură de 1 px); numele rămâne
 * pentru fișele din 35 / 36.
 */
export function SectiuneFisa({ titlu, dreapta, children, className }: { titlu?: ReactNode; dreapta?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <CasetaFisa titlu={titlu} dreapta={dreapta} className={className}>
      <div className="space-y-2">{children}</div>
    </CasetaFisa>
  )
}

/** Comutatorul „Listă / Tabel” din antetul de desktop. */
export const OPTIUNI_VEDERE = [
  { value: 'lista' as const, label: 'Listă' },
  { value: 'tabel' as const, label: 'Tabel' },
]
