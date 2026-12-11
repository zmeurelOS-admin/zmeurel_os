'use client'

import { useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'

import { AntetFisa, CasetaFisa, GrilaDetalii, IstoricMic, Notice, PastilaStare, TabelMic, dText } from '@/components/kit'
import { grilaAnaliza, pasiAnaliza, randuriSubstante, type RandSubstanta } from '@/lib/analize/fisa-desktop'
import { dataScurtaAnaliza, zileLaLaborator } from '@/lib/analize/lista'
import type { AnalizaRow } from '@/lib/analize/model'
import { textPauzaInainte, tratamenteInaintePrelevare, type ActivitatePentruAnaliza, type AplicarePentruAnaliza, type TratamentInainte } from '@/lib/analize/tratamente-inainte'
import { linkFisierAnaliza } from '@/lib/supabase/queries/analize'
import { cn } from '@/lib/utils'

const STARE_SUBSTANTA: Record<RandSubstanta['stare'], { text: string; tone: 'success' | 'danger' | 'neutral' }> = {
  sub: { text: 'sub limită', tone: 'success' },
  peste: { text: 'peste limită', tone: 'danger' },
  nedetectat: { text: 'nedetectat', tone: 'neutral' },
}

/**
 * Fișa unei analize pe desktop (promptul 39, §1), pe forma din prototip: antetul, grila, substanțele (găsit / LMR),
 * etapele și tratamentele din cele 30 de zile dinainte. Aceleași date ca foaia de telefon (`AnalizaFisaContinut`).
 */
export function FisaAnalizaDesktop({
  analiza,
  titlu,
  stare,
  actiuni,
  azi,
  numeParcele,
  aplicari,
  activitati,
}: {
  analiza: AnalizaRow
  titlu: string
  stare?: ReactNode
  actiuni?: ReactNode
  azi: string
  numeParcele: ReadonlyMap<string, string>
  aplicari: readonly AplicarePentruAnaliza[]
  activitati: readonly ActivitatePentruAnaliza[]
}) {
  const pvQuery = useQuery({
    queryKey: ['analize', 'fisier', analiza.pv_poza_path ?? ''],
    queryFn: () => linkFisierAnaliza(analiza.pv_poza_path),
    enabled: Boolean(analiza.pv_poza_path),
    staleTime: 30 * 60_000,
  })
  const tratamente = useMemo(
    () => tratamenteInaintePrelevare({ aplicari, activitati, parcelaIds: analiza.parcele, dataPrelevare: analiza.data_prelevare }),
    [activitati, aplicari, analiza],
  )
  const substante = randuriSubstante(analiza.substante)
  const laLaborator = analiza.status === 'la_laborator'
  const zile = laLaborator ? zileLaLaborator(analiza, azi) : 0

  return (
    <div className="space-y-3" data-fisa="analiza">
      <AntetFisa titlu={titlu} stare={stare} context={analiza.laborator ?? undefined} actiuni={actiuni} />
      {laLaborator ? (
        <Notice tone="info" title={`La laborator de ${zile === 1 ? 'o zi' : `${zile} zile`}`}>
          Când vine buletinul, treci rezultatul.
        </Notice>
      ) : analiza.status === 'neconform' ? (
        <Notice tone="danger" title="Neconform">
          Fără raport public pentru această analiză. Verifică tratamentele de mai jos și vorbește cu laboratorul.
        </Notice>
      ) : null}
      <GrilaDetalii
        elemente={grilaAnaliza(analiza, numeParcele, azi).map((element) => ({
          ...element,
          valoare:
            element.cheie === 'prelevata' && pvQuery.data ? (
              <>
                {element.valoare} ·{' '}
                <a href={pvQuery.data} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
                  poza PV
                </a>
              </>
            ) : (
              element.valoare
            ),
        }))}
      />
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          {!laLaborator ? (
            <CasetaFisa titlu={`Substanțe (${substante.length})`} padding={false}>
              <TabelMic
                coloane={[
                  { id: 'substanta', titlu: 'Substanța', afisare: (rand: RandSubstanta) => <span className="font-semibold">{rand.substanta}</span> },
                  { id: 'gasit', titlu: 'Găsit', afisare: (rand: RandSubstanta) => rand.gasit, dreapta: true },
                  { id: 'lmr', titlu: 'LMR', afisare: (rand: RandSubstanta) => rand.lmr, dreapta: true },
                  {
                    id: 'stare',
                    titlu: 'Stare',
                    afisare: (rand: RandSubstanta) => <PastilaStare tone={STARE_SUBSTANTA[rand.stare].tone}>{STARE_SUBSTANTA[rand.stare].text}</PastilaStare>,
                  },
                ]}
                randuri={substante}
                cheie={(rand) => rand.cheie}
                eticheta="Substanțele găsite"
                gol={analiza.rest_nedetectate ? 'Nicio substanță detectată.' : 'Nicio substanță notată.'}
              />
              {analiza.rest_nedetectate && substante.length > 0 ? (
                <p className={cn('border-t border-border px-3 py-1.5 text-fg-muted', dText.secundar)}>Restul substanțelor analizate: nedetectate.</p>
              ) : null}
            </CasetaFisa>
          ) : null}
          <CasetaFisa titlu="Tratamente în cele 30 de zile dinainte" padding={false}>
            <TabelMic
              coloane={[
                { id: 'produs', titlu: 'Produs', afisare: (rand: TratamentInainte) => <span className="font-semibold">{rand.nume}</span> },
                { id: 'data', titlu: 'Data', afisare: (rand: TratamentInainte) => dataScurtaAnaliza(rand.zi, azi) },
                {
                  id: 'pauza',
                  titlu: 'Pauza',
                  afisare: (rand: TratamentInainte) => <PastilaStare tone={rand.respectata ? 'success' : 'warning'}>{textPauzaInainte(rand)}</PastilaStare>,
                },
              ]}
              randuri={tratamente}
              cheie={(rand) => rand.key}
              eticheta="Tratamentele dinainte de prelevare"
              gol="Niciun tratament notat pe aceste parcele în cele 30 de zile dinainte de prelevare."
            />
          </CasetaFisa>
        </div>
        <div className="min-w-0 space-y-3">
          <CasetaFisa titlu="Etapele" padding={false}>
            <IstoricMic pasi={pasiAnaliza(analiza, azi)} />
          </CasetaFisa>
          <p className={cn('text-fg-muted', dText.secundar)}>Tratamentele vin singure din registru, ca să vezi dacă a fost ceva aproape de prelevare.</p>
        </div>
      </div>
    </div>
  )
}
