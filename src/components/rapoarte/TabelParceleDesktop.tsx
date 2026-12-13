'use client'

/** Tabelul parcelelor unui an, pe desktop: toate coloanele calculului, rândul „Comune” sau comunele împărțite, total. */
import { TabelMic, dText, type ColoanaMica } from '@/components/kit'
import { formatLei, formatNumber } from '@/lib/format-ro'
import {
  cuComuneImpartite,
  ETICHETA_COMUNE,
  ETICHETA_IMPARTIRE,
  totalParcele,
  type ImpartireComune,
  type ProfitPeParcele,
  type RandCuComune,
} from '@/lib/rapoarte/profit-parcela'
import { cn } from '@/lib/utils'

import { leiCuSemn } from './CalculParcela'

type Rand = RandCuComune & { eComune?: boolean }

export function TabelParceleDesktop({ profit, impartire, eticheta }: { profit: ProfitPeParcele; impartire: ImpartireComune; eticheta: string }) {
  const cu = cuComuneImpartite(profit, impartire)
  const total = totalParcele(cu.parcele)
  const randComune: Rand = {
    id: '__comune',
    nume: ETICHETA_COMUNE,
    kg: 0,
    plante: null,
    kgPePlanta: null,
    planteDeAzi: false,
    venit: null,
    cules: 0,
    tratamente: 0,
    alte: 0,
    directe: 0,
    rezultat: -cu.comune,
    investitii: 0,
    comunePartea: 0,
    eComune: true,
  }
  const randuri: Rand[] = cu.impartit ? cu.parcele : [...cu.parcele, randComune]
  const bani = (camp: (rand: Rand) => number) => (rand: Rand) => (rand.eComune ? '' : formatLei(camp(rand)))

  const coloane: ColoanaMica<Rand>[] = [
    { id: 'parcela', titlu: 'Parcelă', afisare: (rand) => <span className={rand.eComune ? 'text-fg-muted' : 'font-medium'}>{rand.nume}</span>, total: 'Total' },
    { id: 'kg', titlu: 'kg', dreapta: true, afisare: (rand) => (rand.eComune ? '' : formatNumber(rand.kg)), total: formatNumber(total.kg) },
    {
      id: 'planta',
      titlu: 'kg/plantă',
      dreapta: true,
      afisare: (rand) => (rand.eComune ? '' : rand.kgPePlanta === null ? '—' : formatNumber(rand.kgPePlanta)),
    },
    {
      id: 'venit',
      titlu: 'Venit estimat',
      dreapta: true,
      afisare: (rand) => (rand.eComune ? '' : rand.venit === null ? '—' : formatLei(rand.venit)),
      total: total.venit === null ? '—' : formatLei(total.venit),
    },
    { id: 'cules', titlu: 'Cules', dreapta: true, afisare: bani((rand) => rand.cules), total: formatLei(total.cules) },
    { id: 'tratamente', titlu: 'Tratamente', dreapta: true, afisare: bani((rand) => rand.tratamente), total: formatLei(total.tratamente) },
    { id: 'alte', titlu: 'Alte directe', dreapta: true, afisare: bani((rand) => rand.alte), total: formatLei(total.alte) },
    ...(cu.impartit
      ? [
          {
            id: 'comune',
            titlu: `Comune împărțite (după ${ETICHETA_IMPARTIRE[impartire].toLocaleLowerCase('ro-RO')})`,
            dreapta: true,
            afisare: bani((rand) => rand.comunePartea),
            total: formatLei(total.comunePartea),
          } satisfies ColoanaMica<Rand>,
        ]
      : []),
    {
      id: 'rezultat',
      titlu: 'Rezultat',
      dreapta: true,
      afisare: (rand) => <span className={rand.eComune ? 'text-fg-muted' : 'font-semibold'}>{rand.rezultat === null ? '—' : leiCuSemn(rand.rezultat)}</span>,
      total: profit.total === null ? '—' : leiCuSemn(profit.total),
    },
    { id: 'investitii', titlu: 'Investiții', dreapta: true, afisare: bani((rand) => rand.investitii), total: formatLei(total.investitii) },
  ]

  if (cu.parcele.length === 0 && cu.comune <= 0) {
    return <p className={cn('p-3 text-fg-muted', dText.secundar)}>Nicio recoltare și nicio cheltuială {eticheta}.</p>
  }
  return (
    <>
      <div className="overflow-x-auto">
        <TabelMic eticheta={`Profit pe parcele ${eticheta}`} randuri={randuri} cheie={(rand) => rand.id} coloane={coloane} />
      </div>
      {cu.faraBaza.length > 0 ? (
        <p className={cn('border-t border-border px-3 py-2 text-fg-muted', dText.secundar)}>
          Fără {impartire === 'suprafata' ? 'suprafață' : 'număr de plante'}, deci nu primesc din comune: {cu.faraBaza.join(', ')}.
        </p>
      ) : null}
    </>
  )
}
