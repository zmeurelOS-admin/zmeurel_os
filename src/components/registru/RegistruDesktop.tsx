'use client'

import { useMemo, type ReactNode } from 'react'

import { CorpDesktop, PlacaCifra, TabelMic, dText, type ColoanaMica } from '@/components/kit'
import { formatLei } from '@/lib/format-ro'
import { NOTA_NEINCLUSE, NOTA_REGISTRU, numeLuna, suma, type RandJurnal, type Sume } from '@/lib/rapoarte/registru'
import { dataRo } from '@/lib/rapoarte/export'
import { cn } from '@/lib/utils'

import { MarcajLipsa } from './MarcajLipsa'
import { observatii } from './afisare'
import type { VedereRegistruProps } from './tipuri'

type RandTabel = { fel: 'rand'; cheie: string; rand: RandJurnal } | { fel: 'total'; cheie: string; text: string; sume: Sume }

const COLOANE_SUME = [
  { id: 'incasariNumerar', titlu: 'Încasări numerar' },
  { id: 'incasariBanca', titlu: 'Încasări bancă' },
  { id: 'platiNumerar', titlu: 'Plăți numerar' },
  { id: 'platiBanca', titlu: 'Plăți bancă' },
] as const

const coloane: ColoanaMica<RandTabel>[] = [
  { id: 'nr', titlu: 'Nr. crt.', afisare: (item) => (item.fel === 'rand' ? <span className="tabular-nums text-fg-muted">{item.rand.nr}</span> : null) },
  { id: 'data', titlu: 'Data', afisare: (item) => (item.fel === 'rand' ? <span className="whitespace-nowrap tabular-nums">{dataRo(item.rand.data)}</span> : null) },
  { id: 'document', titlu: 'Documentul', afisare: (item): ReactNode => (item.fel === 'rand' ? item.rand.document || <span className="text-fg-subtle">—</span> : null) },
  { id: 'explicatii', titlu: 'Explicații', className: 'w-2/5', afisare: (item) => (item.fel === 'rand' ? <span className="break-words">{item.rand.explicatie}</span> : <b>{item.text}</b>) },
  ...COLOANE_SUME.map(
    ({ id, titlu }): ColoanaMica<RandTabel> => ({
      id,
      titlu,
      dreapta: true,
      afisare: (item) => {
        if (item.fel === 'total') return <b className="whitespace-nowrap">{suma(item.sume[id])}</b>
        if (item.rand[id] === 0) return null
        return (
          <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
            {item.rand.faraMetoda ? <MarcajLipsa /> : null}
            {suma(item.rand[id])}
          </span>
        )
      },
    }),
  ),
]

/** Registrul pe desktop: coloanele modelului oficial, cu totalul și cumulul fiecărei luni. Un clic deschide rândul. */
export function RegistruDesktop({ registru, luna, eticheta, onRand }: Pick<VedereRegistruProps, 'registru' | 'luna' | 'eticheta' | 'onRand'>) {
  const randuri = useMemo<RandTabel[]>(
    () =>
      registru.luni.flatMap((item) => [
        ...item.randuri.map((rand): RandTabel => ({ fel: 'rand', cheie: rand.cheie, rand })),
        { fel: 'total', cheie: `t-${item.luna}`, text: `Total ${numeLuna(item.luna).toLocaleLowerCase('ro-RO')}`, sume: item.total },
        { fel: 'total', cheie: `c-${item.luna}`, text: `Cumulat de la 1 ianuarie ${item.luna.slice(0, 4)}`, sume: item.cumulat },
      ]),
    [registru.luni],
  )
  const total = registru.total
  return (
    <CorpDesktop>
      <div className="flex h-full min-h-0 flex-col gap-3 px-5 py-3">
        <section aria-label={`Totalurile, ${eticheta}`} className="grid shrink-0 grid-cols-4 gap-3">
          <PlacaCifra valoare={formatLei(total.incasariNumerar)} eticheta="Încasări în numerar" />
          <PlacaCifra valoare={formatLei(total.incasariBanca)} eticheta="Încasări prin bancă" />
          <PlacaCifra valoare={formatLei(total.platiNumerar)} eticheta="Plăți în numerar" />
          <PlacaCifra valoare={formatLei(total.platiBanca)} eticheta="Plăți prin bancă" />
        </section>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-d-caseta border border-border bg-surface">
          {registru.randuri.length === 0 && luna ? <p className={cn('px-3 pt-3 text-fg-muted', dText.baza)}>Nicio încasare și nicio plată în {eticheta.toLocaleLowerCase('ro-RO')}.</p> : null}
          <TabelMic
            eticheta={`Registrul de încasări și plăți, ${eticheta}`}
            capFix
            randuri={randuri}
            cheie={(item) => item.cheie}
            gol={`Nicio încasare și nicio plată în ${eticheta.toLocaleLowerCase('ro-RO')}.`}
            coloane={coloane}
            onDeschide={(item) => (item.fel === 'rand' ? onRand(item.rand) : undefined)}
          />
        </div>
        <div className={cn('max-h-28 shrink-0 space-y-0.5 overflow-y-auto text-fg-muted', dText.secundar)}>
          <p className="font-semibold text-fg">{NOTA_REGISTRU}</p>
          <p>{[...observatii(registru), NOTA_NEINCLUSE].join(' ')}</p>
        </div>
      </div>
    </CorpDesktop>
  )
}
