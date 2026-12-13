'use client'

import { BigInput, Tile, TileGroup, kitTextAdaptiv as kitText } from '@/components/kit'
import { DOCUMENT_TIPURI, ETICHETA_DOCUMENT, type DocumentTip, type MetodaPlata } from '@/lib/rapoarte/registru'
import { cn } from '@/lib/utils'

/** „Plătit: Cash / Card sau transfer” (opțional: a doua apăsare scoate alegerea). `card` din baza veche rămâne `card`. */
export function PlatitCu({ value, onChange, eticheta = 'Plătit' }: { value: MetodaPlata | null; onChange: (metoda: MetodaPlata | null) => void; eticheta?: string }) {
  return (
    <div className="space-y-1.5">
      <p className={cn('font-semibold text-fg', kitText.secondary)}>{eticheta}</p>
      <TileGroup
        type="single"
        aria-label={eticheta}
        allowDeselect
        value={value === null ? null : value === 'cash' ? 'cash' : 'banca'}
        onValueChange={(ales) => onChange(ales === null ? null : ales === 'cash' ? 'cash' : 'transfer')}
      >
        <Tile size="sm" value="cash" title="Cash" />
        <Tile size="sm" value="banca" title="Card / transfer" />
      </TileGroup>
    </div>
  )
}

export interface DocumentPlata {
  tip: DocumentTip | null
  nr: string
}

export const FARA_DOCUMENT: DocumentPlata = { tip: null, nr: '' }

/** Felul documentului și numărul lui. */
export function CampuriDocument({ value, onChange }: { value: DocumentPlata; onChange: (document: DocumentPlata) => void }) {
  return (
    <div className="space-y-2.5">
      <p className={cn('font-semibold text-fg', kitText.secondary)}>Document</p>
      <TileGroup type="single" columns={3} aria-label="Felul documentului" allowDeselect value={value.tip} onValueChange={(tip) => onChange({ ...value, tip: tip as DocumentTip | null })}>
        {DOCUMENT_TIPURI.map((tip) => (
          <Tile key={tip} size="sm" value={tip} title={tip === 'altul' ? 'Altul' : ETICHETA_DOCUMENT[tip]} />
        ))}
      </TileGroup>
      <BigInput
        label={value.tip === 'altul' ? 'Ce document și numărul' : 'Numărul'}
        placeholder={value.tip === 'altul' ? 'ex. Raport Z 14' : 'ex. 125'}
        value={value.nr}
        maxLength={60}
        autoComplete="off"
        onChange={(event) => onChange({ ...value, nr: event.target.value })}
      />
    </div>
  )
}
