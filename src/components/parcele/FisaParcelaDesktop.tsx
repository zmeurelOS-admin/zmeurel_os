'use client'

import { useState, type ReactNode } from 'react'

import { AntetFisa, Button, CasetaFisa, GrilaDetalii, TabelMic } from '@/components/kit'
import type { ElementGrilaParcela, RandJurnalParcela, RandLastar } from '@/lib/parcele/fisa-desktop'

/** Valoarea unei celule din grilă, cu butonul ei la dreapta (stadiul, lăstarii). */
function cuButon(valoare: ReactNode, buton: { text: string; onClick?: () => void } | null): ReactNode {
  if (!buton?.onClick) return valoare
  return (
    <span className="flex items-center justify-between gap-2">
      <span className="min-w-0">{valoare}</span>
      <Button type="button" variant="quiet" size="d" className="-my-1 shrink-0" onClick={buton.onClick}>
        {buton.text}
      </Button>
    </span>
  )
}

/** Câte intrări din jurnal arată fișa înainte de „Tot jurnalul”: o fișă obișnuită încape la 1440 × 900. */
const JURNAL_SCURT = 6

/**
 * Fișa parcelei pe desktop (promptul 39, §1), pe forma din prototip: antetul, grila (cultura, plantele, stadiul,
 * recolta, profitul estimat la proprietar), stadiul pe lăstari și jurnalul în tabele mici, recolta pe săptămâni,
 * culesul și analiza. Aceleași date ca fișa de telefon; ce ține de parcelă (întrebarea „A început…?”, pauza, solarul)
 * vine din pagină, în `sub`.
 */
export function FisaParcelaDesktop({
  titlu,
  context,
  actiuni,
  grila,
  onActualizeazaStadiu,
  onLastari,
  onEstimare,
  sub,
  lastari,
  jurnal,
  jurnalSeIncarca,
  grafic,
  cules,
  anii,
}: {
  titlu: string
  context?: ReactNode
  actiuni?: ReactNode
  grila: readonly ElementGrilaParcela[]
  /** „Actualizează” în celula stadiului, „Schimbă” la lăstari (cu drept de scriere). */
  onActualizeazaStadiu?: () => void
  onLastari?: () => void
  /** „Pune” / „Schimbă” la producția estimată (cu drept de scriere). */
  onEstimare?: () => void
  /** „A început…?”, pauza, solarul (culturi, microclimat). */
  sub?: ReactNode
  lastari: readonly RandLastar[]
  jurnal: readonly RandJurnalParcela[]
  jurnalSeIncarca: boolean
  grafic?: ReactNode
  cules?: ReactNode
  /** Caseta „Anii”, sub jurnal; cu ea jurnalul scurt are mai puține rânduri, ca fișa să încapă. */
  anii?: ReactNode
}) {
  const [tot, setTot] = useState(false)
  const scurt = anii ? JURNAL_SCURT - 2 : JURNAL_SCURT
  return (
    <div className="space-y-3" data-fisa="parcela">
      <AntetFisa titlu={titlu} context={context} actiuni={actiuni} />
      <GrilaDetalii
        elemente={grila.map((element) => ({
          cheie: element.cheie,
          eticheta: element.eticheta,
          valoare: cuButon(
            element.titlu ? <span title={element.titlu}>{element.valoare}</span> : element.valoare,
            element.cheie === 'stadiu'
              ? { text: 'Actualizează', onClick: onActualizeazaStadiu }
              : element.cheie === 'lastari'
                ? { text: 'Schimbă', onClick: onLastari }
                : element.cheie === 'estimare'
                  ? { text: element.valoare === '—' ? 'Pune' : 'Schimbă', onClick: onEstimare }
                  : null,
          ),
          lat: element.lat,
          ton: element.ton,
          ascuns: element.ascuns,
        }))}
      />
      {sub}
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <CasetaFisa
            titlu="Jurnal"
            padding={false}
            dreapta={
              jurnal.length > scurt ? (
                <Button type="button" variant="quiet" size="d" onClick={() => setTot((v) => !v)}>
                  {tot ? 'Doar ultimele' : `Tot jurnalul (${jurnal.length})`}
                </Button>
              ) : null
            }
          >
            {jurnalSeIncarca ? (
              <div className="m-3 h-16 animate-pulse rounded-d bg-surface-muted" aria-busy="true" aria-label="Se încarcă jurnalul" />
            ) : (
              <TabelMic
                coloane={[
                  { id: 'data', titlu: 'Data', afisare: (rand: RandJurnalParcela) => <span className="whitespace-nowrap">{rand.data}</span> },
                  { id: 'ce', titlu: 'Ce', afisare: (rand: RandJurnalParcela) => <span className="font-semibold">{rand.ce}</span> },
                  { id: 'detalii', titlu: 'Detalii', afisare: (rand: RandJurnalParcela) => rand.detalii },
                ]}
                randuri={tot ? jurnal : jurnal.slice(0, scurt)}
                cheie={(rand) => rand.cheie}
                eticheta="Jurnalul parcelei"
                gol="Nimic notat încă. Recoltările, tratamentele, lucrările și stadiile parcelei apar aici, pe zile."
              />
            )}
          </CasetaFisa>
          {anii}
        </div>
        <div className="min-w-0 space-y-3">
          {lastari.length > 0 ? (
            <CasetaFisa titlu="Stadiul pe lăstari" padding={false}>
              <TabelMic
                coloane={[
                  { id: 'lastar', titlu: 'Lăstarul', afisare: (rand: RandLastar) => <span className="font-semibold">{rand.lastar}</span> },
                  { id: 'stadiu', titlu: 'Stadiul', afisare: (rand: RandLastar) => rand.stadiu },
                  { id: 'din', titlu: 'Din', afisare: (rand: RandLastar) => rand.din },
                ]}
                randuri={lastari}
                cheie={(rand) => rand.cheie}
                eticheta="Stadiul pe lăstari"
              />
            </CasetaFisa>
          ) : null}
          {cules}
          {grafic}
        </div>
      </div>
    </div>
  )
}
