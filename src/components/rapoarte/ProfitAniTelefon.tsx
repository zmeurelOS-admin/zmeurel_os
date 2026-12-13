'use client'

/** „Profit pe parcele” pe telefon: comutatorul comunelor, un rând pe parcelă (atins = calculul), comune și total. */
import { useState } from 'react'

import { EmptyState, ListRow, Segments, kitTextAdaptiv as kitText } from '@/components/kit'
import { formatKg, formatLei, formatNumber } from '@/lib/format-ro'
import {
  cuComuneImpartite,
  ETICHETA_COMUNE,
  ETICHETA_IMPARTIRE,
  regulaProfit,
  textDiferentaIncasat,
  totalParcele,
  type ImpartireComune,
  type ProfitPeParcele,
} from '@/lib/rapoarte/profit-parcela'
import { cn } from '@/lib/utils'

import { CalculParcela, leiCuSemn } from './CalculParcela'

export const OPTIUNI_IMPARTIRE: ReadonlyArray<{ value: ImpartireComune; label: string }> = (['nu', 'suprafata', 'plante'] as const).map((value) => ({
  value,
  label: ETICHETA_IMPARTIRE[value],
}))

const cifra = (text: string) => <span className={cn('whitespace-nowrap font-extrabold tabular-nums text-fg', kitText.base)}>{text}</span>

export function ProfitAniTelefon({
  profit,
  an,
  impartire,
  onImpartire,
}: {
  profit: ProfitPeParcele
  /** Anul sau eticheta perioadei („sezonul 01.03 – 30.11”). */
  an: number | string
  impartire: ImpartireComune
  onImpartire: (value: ImpartireComune) => void
}) {
  const [ales, setAles] = useState<string | null>(null)
  const cu = cuComuneImpartite(profit, impartire)
  const total = totalParcele(cu.parcele)
  const diferenta = textDiferentaIncasat(profit)

  return (
    <div className="space-y-3.5">
      <div className="space-y-1.5">
        <p className={cn('px-1 font-semibold text-fg', kitText.secondary)}>Împarte comunele după</p>
        <Segments aria-label="Împarte comunele după" options={OPTIUNI_IMPARTIRE} value={impartire} onValueChange={onImpartire} />
      </div>

      {cu.parcele.length === 0 ? (
        <EmptyState title={`Nimic pe parcele în ${an}`} description="Nicio recoltare și nicio cheltuială cu parcela pusă în anul ales." />
      ) : (
        <ul aria-label={`Parcelele în ${an}`} className="space-y-2">
          {cu.parcele.map((rand) => (
            <li key={rand.id}>
              <ListRow
                avatar={false}
                title={rand.nume}
                detail={`${formatKg(rand.kg)}${rand.kgPePlanta !== null && rand.kg > 0 ? ` · ${formatNumber(rand.kgPePlanta)} kg/plantă` : ''}`}
                trailing={cifra(rand.rezultat === null ? '—' : leiCuSemn(rand.rezultat))}
                onClick={() => setAles(rand.id)}
                aria-label={`${rand.nume}: rezultat ${rand.rezultat === null ? 'necunoscut' : leiCuSemn(rand.rezultat)}. Vezi calculul`}
              />
            </li>
          ))}
          {!cu.impartit ? (
            <li>
              <ListRow avatar={false} title={ETICHETA_COMUNE} detail="Cheltuieli fără parcelă" trailing={cifra(leiCuSemn(-cu.comune))} />
            </li>
          ) : null}
        </ul>
      )}

      {cu.parcele.length > 0 || cu.comune > 0 ? (
        <div className="space-y-1 rounded-box border border-border bg-surface p-3.5">
          <p className="flex flex-wrap items-baseline justify-between gap-2">
            <span className={cn('font-bold text-fg', kitText.base)}>Total {an}</span>
            {cifra(profit.total === null ? '—' : leiCuSemn(profit.total))}
          </p>
          <p className={cn('text-fg-muted', kitText.secondary)}>
            {formatKg(total.kg)} recoltate{total.investitii > 0 ? ` · investiții ${formatLei(total.investitii)}, care nu scad` : ''}
          </p>
        </div>
      ) : null}

      {cu.faraBaza.length > 0 ? (
        <p className={cn('px-1 text-fg-muted', kitText.helper)}>
          Fără {impartire === 'suprafata' ? 'suprafață' : 'număr de plante'}, deci nu primesc din comune: {cu.faraBaza.join(', ')}.
        </p>
      ) : null}
      <p className={cn('px-1 text-fg-subtle', kitText.helper)}>
        {profit.pretMediuKg === null ? `Nicio vânzare încasată în ${an}: venitul pe parcelă nu se poate estima. ` : `Preț mediu încasat: ${formatLei(profit.pretMediuKg)}/kg. `}
        {regulaProfit(impartire)}
      </p>
      {diferenta ? <p className={cn('px-1 text-fg-subtle', kitText.helper)}>{diferenta}</p> : null}

      <CalculParcela rand={cu.parcele.find((rand) => rand.id === ales) ?? null} an={an} impartire={impartire} comune={cu.comune} onClose={() => setAles(null)} />
    </div>
  )
}
