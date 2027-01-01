'use client'

import type { ReactNode } from 'react'
import Link from '@/components/app/LinkLaCerere'

import { AntetFisa, Button, CasetaFisa, GrilaDetalii, TabelMic, dText } from '@/components/kit'
import type { ElementGrilaProdus, RandMiscare } from '@/lib/magazie/fisa-produs'
import { cn } from '@/lib/utils'

/**
 * Fișa produsului din Magazie pe desktop (promptul 39, §1), pe forma din prototip: antetul, grila (stocul, cât
 * ajunge, pragul cu „Schimbă”, valoarea și prețul mediu doar la proprietar) și tabelul mișcărilor. Aceleași date ca
 * fișa de telefon.
 */
export function FisaProdusMagazieDesktop({
  titlu,
  context,
  stare,
  actiuni,
  grila,
  miscari,
  cuPret,
  esteProprietar,
  onSchimbaPrag,
  incarcaMiscari,
}: {
  titlu: string
  context?: ReactNode
  stare?: ReactNode
  actiuni?: ReactNode
  grila: readonly ElementGrilaProdus[]
  miscari: readonly RandMiscare[]
  /** Coloana prețului (doar proprietarul vede prețuri). */
  cuPret: boolean
  esteProprietar: boolean
  /** `undefined` = fără drept de scriere. */
  onSchimbaPrag?: () => void
  incarcaMiscari: boolean
}) {
  return (
    <div className="space-y-3" data-fisa="magazie">
      <AntetFisa titlu={titlu} stare={stare} context={context} actiuni={actiuni} />
      <GrilaDetalii
        elemente={grila.map((element) => ({
          cheie: element.cheie,
          eticheta: element.eticheta,
          ton: element.ton,
          valoare:
            element.cheie === 'prag' && onSchimbaPrag ? (
              <span className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-words">{element.valoare}</span>
                <Button type="button" variant="quiet" size="d" className="-my-1 shrink-0" onClick={onSchimbaPrag}>
                  Schimbă
                </Button>
              </span>
            ) : (
              element.valoare
            ),
        }))}
      />
      <CasetaFisa titlu={`Mișcări (${miscari.length})`} padding={false}>
        {incarcaMiscari ? (
          <div className="m-3 h-16 animate-pulse rounded-d bg-surface-muted" aria-busy="true" aria-label="Se încarcă mișcările" />
        ) : (
          <TabelMic
            coloane={[
              { id: 'data', titlu: 'Data', afisare: (rand: RandMiscare) => rand.data },
              {
                id: 'felul',
                titlu: 'Mișcarea',
                afisare: (rand: RandMiscare) => <span className={rand.ton === 'avertizare' ? 'font-semibold text-warning-text' : 'font-semibold'}>{rand.felul}</span>,
              },
              { id: 'cantitate', titlu: 'Cantitate', afisare: (rand: RandMiscare) => rand.cantitate, dreapta: true },
              {
                id: 'detalii',
                titlu: 'Detalii',
                afisare: (rand: RandMiscare) =>
                  rand.aplicareId ? (
                    <Link href={`/tratamente?aplicare=${encodeURIComponent(rand.aplicareId)}`} className="text-primary underline-offset-2 hover:underline">
                      {rand.detalii}
                    </Link>
                  ) : (
                    rand.detalii
                  ),
              },
              ...(cuPret ? [{ id: 'pret', titlu: 'Preț', afisare: (rand: RandMiscare) => rand.pret ?? '—', dreapta: true }] : []),
            ]}
            randuri={miscari}
            cheie={(rand) => rand.cheie}
            eticheta="Mișcările produsului"
            gol="Nicio mișcare încă."
          />
        )}
      </CasetaFisa>
      <p className={cn('text-fg-muted', dText.secundar)}>
        Fiecare ieșire duce la tratamentul ei.{esteProprietar ? ' Prețurile le vezi doar tu.' : ''}
      </p>
    </div>
  )
}
