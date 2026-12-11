'use client'

import type { ReactNode } from 'react'

import { AntetFisa, CasetaFisa, GrilaDetalii, Notice, TabelMic, dText } from '@/components/kit'
import type { FisaAplicare, RandProdusFisa } from '@/lib/tratamente/fisa-aplicare'
import { cn } from '@/lib/utils'

/**
 * Fișa aplicării de tratament pe desktop (promptul 39, §1), pe forma din prototip: antetul, grila detaliilor, tabelul
 * produselor (doza, cât s-a folosit, magazia, maximul pe sezon), apoi linia planului și nota. Datele vin din
 * `fisaAplicare`.
 */
export function FisaAplicareDesktop({
  fisa,
  stare,
  actiuni,
  importat,
  doarCitire,
}: {
  fisa: FisaAplicare
  stare?: ReactNode
  actiuni?: ReactNode
  importat: boolean
  /** Operatorul cu „Citește” pe Tratamente. */
  doarCitire: boolean
}) {
  const cuSezon = fisa.produse.some((produs) => produs.sezon)
  const coloane = [
    { id: 'produs', titlu: 'Produs', afisare: (rand: RandProdusFisa) => <span className="font-semibold">{rand.produs}</span> },
    { id: 'doza', titlu: 'Doza', afisare: (rand: RandProdusFisa) => rand.doza },
    { id: 'cantitate', titlu: 'Folosit', afisare: (rand: RandProdusFisa) => rand.cantitate, dreapta: true },
    {
      id: 'magazie',
      titlu: 'Magazia',
      afisare: (rand: RandProdusFisa) => <span className={rand.magazie === '—' ? 'text-fg-subtle' : undefined}>{rand.magazie}</span>,
    },
    ...(cuSezon ? [{ id: 'sezon', titlu: 'Pe sezon', afisare: (rand: RandProdusFisa) => rand.sezon ?? '—' }] : []),
  ]
  const jos = Boolean(fisa.dinPlan || fisa.nota || importat || doarCitire)

  return (
    <div className="space-y-3" data-fisa="aplicare">
      <AntetFisa titlu={fisa.titlu} stare={stare} context={fisa.context} actiuni={actiuni} />
      <GrilaDetalii
        elemente={fisa.grila.map((element) => ({
          cheie: element.cheie,
          eticheta: element.eticheta,
          valoare: element.titlu ? <span title={element.titlu}>{element.valoare}</span> : element.valoare,
          lat: element.lat,
        }))}
      />
      <CasetaFisa titlu={fisa.produse.length === 1 ? 'Produsul' : `Produse (${fisa.produse.length})`} padding={false}>
        <TabelMic coloane={coloane} randuri={fisa.produse} cheie={(rand) => rand.cheie} eticheta="Produsele aplicării" gol="Fără produse notate." />
      </CasetaFisa>
      {jos ? (
        <div className="grid items-start gap-3 xl:grid-cols-2">
          {importat ? (
            <Notice tone="info" title="Importat din Activități">
              Notat înainte de modulul Tratamente. Se vede aici doar pentru citire; îl schimbi din Activități.
            </Notice>
          ) : null}
          {fisa.dinPlan ? (
            <CasetaFisa titlu="Din plan">
              <dl className={cn('grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1', dText.baza)}>
                <dt className="text-fg-subtle">Planul</dt>
                <dd className="font-semibold">{fisa.dinPlan.plan}</dd>
                <dt className="text-fg-subtle">Stadiul</dt>
                <dd className="font-semibold">{fisa.dinPlan.stadiu}</dd>
                {fisa.dinPlan.scop ? (
                  <>
                    <dt className="text-fg-subtle">Scopul</dt>
                    <dd>{fisa.dinPlan.scop}</dd>
                  </>
                ) : null}
                {fisa.dinPlan.repetare ? (
                  <>
                    <dt className="text-fg-subtle">Repetare</dt>
                    <dd>{fisa.dinPlan.repetare}</dd>
                  </>
                ) : null}
              </dl>
            </CasetaFisa>
          ) : null}
          {fisa.nota ? (
            <CasetaFisa titlu="Notă">
              <p className="whitespace-pre-line break-words">{fisa.nota}</p>
            </CasetaFisa>
          ) : null}
          {doarCitire && !importat ? (
            <p className={cn('text-fg-muted', dText.secundar)}>Ai doar citire pe tratamente. Proprietarul fermei îți poate da și scriere.</p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
