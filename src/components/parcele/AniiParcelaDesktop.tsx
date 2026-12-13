'use client'

/** Caseta „Anii” din fișa de desktop: ultimii 3 ani, apoi „Toți anii”; la proprietar, rândul deschide calculul. */
import { useState } from 'react'

import { Button, CasetaFisa, TabelMic, type ColoanaMica } from '@/components/kit'
import { CalculParcela, leiCuSemn } from '@/components/rapoarte/CalculParcela'
import { formatKg, formatNumber } from '@/lib/format-ro'
import { textTendinta, type AnParcela } from '@/lib/rapoarte/profit-parcela'

import type { AniiParcelaData } from './useAniiParcela'

const ANI_SCURT = 3

export function AniiParcelaDesktop({ date }: { date: AniiParcelaData }) {
  const [an, setAn] = useState<number | null>(null)
  const [toti, setToti] = useState(false)
  if (date.ani.length === 0) return null
  const calcul = an === null ? null : date.calcul(an)

  const coloane: ColoanaMica<AnParcela>[] = [
    { id: 'an', titlu: 'An', afisare: (rand) => <span className="font-semibold">{rand.an}</span> },
    { id: 'kg', titlu: 'Recoltat', dreapta: true, afisare: (rand) => formatKg(rand.kg) },
    { id: 'planta', titlu: 'kg/plantă', dreapta: true, afisare: (rand) => (rand.kgPePlanta === null ? '—' : formatNumber(rand.kgPePlanta)) },
    { id: 'tendinta', titlu: 'Față de anul dinainte', dreapta: true, afisare: (rand) => textTendinta(rand.tendinta) ?? '—' },
    ...(date.cuBani
      ? [{ id: 'rezultat', titlu: 'Rezultat', dreapta: true, afisare: (rand) => (rand.rezultat === null ? '—' : <span className="whitespace-nowrap">{leiCuSemn(rand.rezultat)}</span>) } satisfies ColoanaMica<AnParcela>]
      : []),
  ]

  return (
    <CasetaFisa
      titlu="Anii"
      padding={false}
      dreapta={
        date.ani.length > ANI_SCURT ? (
          <Button type="button" variant="quiet" size="d" onClick={() => setToti((v) => !v)}>
            {toti ? 'Doar ultimii' : `Toți anii (${date.ani.length})`}
          </Button>
        ) : null
      }
    >
      <div data-anii>
        <TabelMic
          eticheta="Anii parcelei"
          coloane={coloane}
          randuri={toti ? date.ani : date.ani.slice(0, ANI_SCURT)}
          cheie={(rand) => String(rand.an)}
          onDeschide={date.cuBani ? (rand) => setAn(rand.an) : undefined}
        />
      </div>
      <CalculParcela rand={calcul?.rand ?? null} an={an ?? 0} comune={calcul?.comune ?? 0} onClose={() => setAn(null)} />
    </CasetaFisa>
  )
}
