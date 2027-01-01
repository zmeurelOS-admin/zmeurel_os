'use client'

import { useState, type ReactNode } from 'react'

import { GraficCapcane } from '@/components/capcane/GraficCapcane'
import { AntetFisa, Button, CasetaFisa, GrilaDetalii, PastilaStare, TabelMic, dText } from '@/components/kit'
import type { ElementGrilaCapcane, RandVerificare } from '@/lib/capcane/fisa-grup'
import type { SaptamanaCapturi } from '@/lib/capcane/saptamani'
import { cuAn } from '@/lib/format-ro'
import { ziCuDataRo } from '@/lib/tratamente/zile'
import { cn } from '@/lib/utils'

/** Câte verificări se văd fără „Toate”: o fișă obișnuită încape la 1440 × 900 fără derulare. */
const VERIFICARI_VIZIBILE = 6

export interface TratamentGrup {
  zi: string
  titlu: string
  text: string
}

/**
 * Fișa grupului de capcane pe desktop (promptul 39, §1), pe forma din prototip: antetul, grila, graficul pe
 * săptămâni (cu pragul), verificările și tratamentele parcelei în tabele mici. Aceleași date ca fișa de telefon.
 */
export function FisaGrupCapcaneDesktop({
  titlu,
  context,
  stare,
  actiuni,
  grila,
  verificari,
  saptamani,
  pestePragPeSaptamana,
  pragCapturi,
  notaGrafic,
  tratamente,
  parcela,
  pozaUrl,
  faraVerificari,
  azi,
}: {
  titlu: string
  context?: ReactNode
  stare?: ReactNode
  actiuni?: ReactNode
  grila: readonly ElementGrilaCapcane[]
  verificari: readonly RandVerificare[]
  saptamani: readonly SaptamanaCapturi[]
  pestePragPeSaptamana: readonly boolean[]
  pragCapturi: number | null
  notaGrafic: string
  tratamente: readonly TratamentGrup[]
  parcela: string
  pozaUrl: string | null
  /** Textul când nu există verificări („Prima verificare: mâine.”). */
  faraVerificari: string
  /** Ziua de azi: un tratament din alt an își arată anul. */
  azi: string
}) {
  const [toate, setToate] = useState(false)
  const vizibile = toate ? verificari : verificari.slice(0, VERIFICARI_VIZIBILE)
  const tratamenteNoi = tratamente.slice().reverse()

  return (
    <div className="space-y-3" data-fisa="capcane">
      <AntetFisa titlu={titlu} stare={stare} context={context} actiuni={actiuni} />
      <GrilaDetalii elemente={grila} />
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <CasetaFisa titlu="Capturi pe săptămână">
            {saptamani.length > 0 ? (
              <div className="space-y-1.5">
                <GraficCapcane saptamani={[...saptamani]} pestePrag={[...pestePragPeSaptamana]} pragCapturi={pragCapturi} tratamente={[...tratamente]} />
                <p className={cn('text-fg-muted', dText.secundar)}>{notaGrafic}</p>
              </div>
            ) : (
              <p className="text-fg-muted">{faraVerificari}</p>
            )}
          </CasetaFisa>
          {tratamenteNoi.length > 0 ? (
            <CasetaFisa titlu={`Tratamente pe ${parcela}`} padding={false}>
              <TabelMic
                coloane={[
                  { id: 'data', titlu: 'Data', afisare: (rand: TratamentGrup) => cuAn(ziCuDataRo(rand.zi), rand.zi, azi, '.') },
                  { id: 'tip', titlu: 'Tipul', afisare: (rand: TratamentGrup) => rand.titlu },
                  { id: 'produse', titlu: 'Produse', afisare: (rand: TratamentGrup) => rand.text },
                ]}
                randuri={tratamenteNoi.slice(0, 4)}
                cheie={(rand, index) => `${rand.zi}-${index}`}
                eticheta={`Tratamente pe ${parcela}`}
              />
            </CasetaFisa>
          ) : null}
        </div>
        <div className="min-w-0 space-y-3">
          <CasetaFisa
            titlu={`Verificări (${verificari.length})`}
            padding={false}
            dreapta={
              verificari.length > VERIFICARI_VIZIBILE ? (
                <Button type="button" variant="quiet" size="d" onClick={() => setToate((v) => !v)}>
                  {toate ? 'Doar ultimele' : `Toate (${verificari.length})`}
                </Button>
              ) : null
            }
          >
            <TabelMic
              coloane={[
                { id: 'data', titlu: 'Data', afisare: (rand: RandVerificare) => rand.data },
                {
                  id: 'capturi',
                  titlu: 'Capturi',
                  afisare: (rand: RandVerificare) => (
                    <span>
                      {rand.capturi}
                      {rand.peCapcana ? <span className="text-fg-subtle"> ({rand.peCapcana})</span> : null}
                    </span>
                  ),
                },
                // Fără prag pentru tip, coloana nu spune nimic.
                ...(pragCapturi !== null
                  ? [
                      {
                        id: 'prag',
                        titlu: 'Prag',
                        afisare: (rand: RandVerificare) => (rand.pestePrag ? <PastilaStare tone="warning">peste prag</PastilaStare> : <span className="text-fg-subtle">sub</span>),
                      },
                    ]
                  : []),
                { id: 'detalii', titlu: 'Note', afisare: (rand: RandVerificare) => rand.detalii ?? '—' },
              ]}
              randuri={vizibile}
              cheie={(rand) => rand.zi}
              eticheta="Verificările grupului"
              gol="Încă nicio verificare."
            />
          </CasetaFisa>
          {pozaUrl ? (
            <CasetaFisa titlu="Poza" padding={false}>
              {/* eslint-disable-next-line @next/next/no-img-element -- link semnat din bucketul privat */}
              <img src={pozaUrl} alt={`Capcanele de pe ${parcela}`} className="max-h-40 w-full object-cover" />
            </CasetaFisa>
          ) : null}
        </div>
      </div>
    </div>
  )
}
