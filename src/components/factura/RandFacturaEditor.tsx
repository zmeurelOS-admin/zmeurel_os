'use client'

import { useState } from 'react'

import {
  BigInput,
  Button,
  ListRow,
  Segments,
  StepFormTitle,
  Tile,
  TileGroup,
  ToggleRow,
  formatDecimal,
  parseDecimal,
  kitTextAdaptiv as kitText,
} from '@/components/kit'
import { AlegeProdus } from '@/components/tratamente/AlegeProdus'
import { cantitateRand, categorieProdus, cuProdus, type ProdusRand, type RandVerificare } from '@/lib/factura/randuri'
import { CATEGORII_CHELTUIELI, type CategorieCheltuiala } from '@/lib/financial/categories'
import { ETICHETA_UNITATE, UNITATI_STOC, type UnitateStoc } from '@/lib/magazie/unitati'
import type { ProdusCatalog } from '@/lib/tratamente/model'
import { cn } from '@/lib/utils'

const TIPURI: Array<{ value: string; label: string }> = [
  { value: 'fungicid', label: 'Fungicid' },
  { value: 'insecticid', label: 'Insecticid' },
  { value: 'erbicid', label: 'Erbicid' },
  { value: 'foliar', label: 'Foliar' },
  { value: 'ingrasamant', label: 'Îngrășământ' },
  { value: 'altul', label: 'Altul' },
]

export type VedereRand = null | 'lista' | 'nou'

const text = (value: number | null) => (value === null ? '' : formatDecimal(value))

/** Corectarea unui rând de pe factură: produsul, cantitatea, prețul și categoria. Ține locul listei. */
export function RandFacturaEditor({
  rand,
  catalog,
  stocUnitati,
  cuBani,
  esteProprietar,
  vedere,
  onVedere: setVedere,
  onSchimba,
  onGata,
}: {
  rand: RandVerificare
  catalog: readonly ProdusCatalog[]
  /** Unitatea produselor deja în Magazie. */
  stocUnitati: ReadonlyMap<string, UnitateStoc>
  cuBani: boolean
  esteProprietar: boolean
  /** Lista de produse sau „Produs nou” țin locul rândului; „Înapoi” le închide din formular. */
  vedere: VedereRand
  onVedere: (vedere: VedereRand) => void
  onSchimba: (rand: RandVerificare) => void
  onGata: () => void
}) {
  const [cantitate, setCantitate] = useState<string | null>(null)
  const [continut, setContinut] = useState(() => text(rand.continut))
  const [pret, setPret] = useState(() => text(rand.pret))
  const [numeNou, setNumeNou] = useState(() => (rand.produs?.id === null ? rand.produs.nume : ''))
  const [tipNou, setTipNou] = useState(() => (rand.produs?.id === null ? rand.produs.tip : 'altul'))

  const socotit = cantitateRand(rand)
  const cereMarime = !rand.doarCheltuiala && rand.produs !== null && ('lipsa' in socotit ? socotit.lipsa === 'marime' : rand.continut !== null)
  const cantitateText = cantitate ?? ('cantitate' in socotit ? formatDecimal(socotit.cantitate) : '')

  const alege = (produs: ProdusRand) => {
    onSchimba(cuProdus(rand, produs, produs.id ? stocUnitati.get(produs.id) : undefined))
    setCantitate(null)
    setVedere(null)
  }

  if (vedere === 'lista') {
    return (
      <AlegeProdus
        catalog={catalog}
        recente={[]}
        doarZmeur={false}
        dejaAlese={new Set()}
        onAlege={(produs) => produs && alege({ id: produs.id, nume: produs.nume_comercial, tip: produs.tip })}
        onProdusNou={() => setVedere('nou')}
      />
    )
  }

  if (vedere === 'nou') {
    return (
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (numeNou.trim()) alege({ id: null, nume: numeNou.trim(), tip: tipNou })
        }}
      >
        <StepFormTitle>Produs nou</StepFormTitle>
        <BigInput label="Numele produsului" value={numeNou} onChange={(event) => setNumeNou(event.target.value)} maxLength={120} autoFocus />
        <TileGroup type="single" columns={2} aria-label="Ce fel de produs" value={tipNou} onValueChange={(value) => value && setTipNou(value as string)}>
          {TIPURI.map((tip) => (
            <Tile key={tip.value} size="sm" value={tip.value} title={tip.label} />
          ))}
        </TileGroup>
        <Button type="submit" variant="primary" size="touch-lg" className="w-full" disabled={!numeNou.trim()}>
          Folosește produsul nou
        </Button>
      </form>
    )
  }

  const sugestii = rand.produs ? [] : rand.potrivire.candidati.slice(0, 3)
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSchimba({ ...rand, verificat: true })
        onGata()
      }}
    >
      <div className="space-y-1">
        <StepFormTitle>Verifică rândul</StepFormTitle>
        <p className={cn('break-words text-fg-muted', kitText.secondary)}>Pe document: {rand.denumire}</p>
      </div>

      <ToggleRow
        title="Doar cheltuială"
        subtitle="Nu intră în Magazie (transport, reducere, alt lucru)."
        checked={rand.doarCheltuiala}
        onCheckedChange={(doar) => onSchimba({ ...rand, doarCheltuiala: doar, categorie: doar ? 'Altele' : categorieProdus(rand.produs?.tip ?? 'altul') })}
      />

      {!rand.doarCheltuiala ? (
        <>
          {sugestii.length > 0 ? (
            <ul className="space-y-2" aria-label="Produse asemănătoare">
              {sugestii.map((candidat) => (
                <li key={candidat.id}>
                  <ListRow
                    avatar={false}
                    title={candidat.nume}
                    detail={candidat.inMagazie ? 'în magazie' : 'din catalog'}
                    onClick={() => alege({ id: candidat.id, nume: candidat.nume, tip: candidat.tip })}
                  />
                </li>
              ))}
            </ul>
          ) : null}
          <Button type="button" variant="neutral" size="touch" className="w-full min-w-0" onClick={() => setVedere('lista')}>
            <span className="truncate">{rand.produs ? `${rand.produs.nume}${rand.produs.id ? '' : ' (nou)'} · Schimbă` : 'Alege produsul'}</span>
          </Button>
          {!rand.produs ? (
            <Button
              type="button"
              variant="quiet"
              size="touch"
              className="w-full"
              onClick={() => {
                setNumeNou(rand.denumire.slice(0, 120))
                setVedere('nou')
              }}
            >
              Produs nou
            </Button>
          ) : null}

          {rand.produs && !rand.unitateFixa ? (
            <Segments
              aria-label="Unitatea în Magazie"
              options={UNITATI_STOC.map((value) => ({ value, label: value === 'buc' ? 'bucăți' : ETICHETA_UNITATE[value] }))}
              value={rand.unitate}
              onValueChange={(unitate) => {
                setCantitate(null)
                onSchimba({ ...rand, unitate, cantitateScrisa: null })
              }}
            />
          ) : null}

          {cereMarime ? (
            <BigInput
              label={rand.unitate === 'l' ? 'Câți litri are o bucată?' : 'Câte kg are o bucată?'}
              unit={rand.unitate}
              inputMode="decimal"
              value={continut}
              onChange={(event) => {
                setContinut(event.target.value)
                setCantitate(null)
                onSchimba({ ...rand, continut: parseDecimal(event.target.value), cantitateScrisa: null })
              }}
            />
          ) : null}

          <BigInput
            label="Cantitatea care intră"
            unit={rand.unitate}
            inputMode="decimal"
            value={cantitateText}
            onChange={(event) => {
              setCantitate(event.target.value)
              onSchimba({ ...rand, cantitateScrisa: parseDecimal(event.target.value) })
            }}
            // Golit (sau zero) și părăsit: se arată iar cantitatea socotită, cea care s-ar salva.
            onBlur={() => {
              if (cantitate !== null && !((parseDecimal(cantitate) ?? 0) > 0)) setCantitate(null)
            }}
          />
        </>
      ) : null}

      {esteProprietar ? (
        <BigInput
          label="Preț plătit pe rând (cu TVA)"
          unit="lei"
          inputMode="decimal"
          value={pret}
          onChange={(event) => {
            setPret(event.target.value)
            onSchimba({ ...rand, pret: parseDecimal(event.target.value) })
          }}
        />
      ) : null}

      {cuBani ? (
        <div className="space-y-2">
          <p className={cn('font-semibold text-fg', kitText.secondary)}>Categoria cheltuielii</p>
          <TileGroup type="single" columns={2} aria-label="Categoria cheltuielii" value={rand.categorie} onValueChange={(value) => value && onSchimba({ ...rand, categorie: value as CategorieCheltuiala })}>
            {CATEGORII_CHELTUIELI.map((categorie) => (
              <Tile key={categorie} size="sm" value={categorie} title={categorie} />
            ))}
          </TileGroup>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant="neutral"
          size="touch-lg"
          onClick={() => {
            onSchimba({ ...rand, scos: true })
            onGata()
          }}
        >
          Scoate
        </Button>
        <Button type="submit" variant="primary" size="touch-lg">
          Gata
        </Button>
      </div>
    </form>
  )
}
