'use client'

/** „Anii” pe telefon, în fila „Sezon” a fișei: un rând pe an; la proprietar, atins arată calculul. */
import { useState } from 'react'

import { ListRow, kitTextAdaptiv as kitText } from '@/components/kit'
import { CalculParcela, leiCuSemn } from '@/components/rapoarte/CalculParcela'
import { formatKg, formatNumber } from '@/lib/format-ro'
import { textTendinta, type AnParcela } from '@/lib/rapoarte/profit-parcela'
import { cn } from '@/lib/utils'

import type { AniiParcelaData } from './useAniiParcela'

const detaliu = (rand: AnParcela) =>
  [
    rand.kgPePlanta !== null ? `${formatNumber(rand.kgPePlanta)} kg/plantă${rand.planteDeAzi ? ' (plantele de azi)' : ''}` : null,
    textTendinta(rand.tendinta),
    rand.rezultat !== null ? `rezultat ${leiCuSemn(rand.rezultat)}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

export function AniiParcela({ date }: { date: AniiParcelaData }) {
  const [an, setAn] = useState<number | null>(null)
  if (date.ani.length === 0) return null
  const calcul = an === null ? null : date.calcul(an)

  return (
    <section aria-label="Anii" data-anii className="space-y-2">
      <h3 className={cn('px-1 pt-1 font-bold text-fg', kitText.base)}>Anii</h3>
      <ul className="space-y-2">
        {date.ani.map((rand) => (
          <li key={rand.an}>
            <ListRow
              avatar={false}
              title={String(rand.an)}
              detail={detaliu(rand) || undefined}
              trailing={<span className={cn('whitespace-nowrap font-extrabold tabular-nums text-fg', kitText.base)}>{formatKg(rand.kg)}</span>}
              onClick={date.cuBani ? () => setAn(rand.an) : undefined}
              chevron={false}
            />
          </li>
        ))}
      </ul>
      <CalculParcela rand={calcul?.rand ?? null} an={an ?? 0} comune={calcul?.comune ?? 0} onClose={() => setAn(null)} />
    </section>
  )
}
