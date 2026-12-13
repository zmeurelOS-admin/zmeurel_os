'use client'

/** Estimarea pe fișa de telefon a parcelei (promptul 44, §1.5): progresul cu ritmul, sau întrebarea „Cât estimezi?”. */
import { useState } from 'react'
import { Scale } from 'lucide-react'

import { Button, ListRow, ProgressBar, kitTextAdaptiv as kitText } from '@/components/kit'
import { formatNumber } from '@/lib/format-ro'
import { ETICHETA_LASTAR_RECOLTA, FORMULA_RITM, textProgres, textRitm } from '@/lib/parcele/estimare'
import type { ModLastari } from '@/lib/parcele/lastari'
import { cn } from '@/lib/utils'

import { FoaieEstimare } from './FoaieEstimare'
import type { EstimareParcelaData } from './useEstimareParcela'

export function CardEstimare({ parcela, mod, date }: { parcela: { id: string; nr_plante?: number | null }; mod: ModLastari | null; date: EstimareParcelaData }) {
  const [foaie, setFoaie] = useState(false)
  const { situatie, poateScrie, vedeRecoltari } = date
  const { progres, total, lastari } = situatie
  const areCeva = total !== null || lastari.length > 0
  const deschide = () => setFoaie(true)
  const foaieEstimare = foaie ? <FoaieEstimare open={foaie} onOpenChange={setFoaie} parcela={parcela} situatie={situatie} mod={mod} /> : null

  if (!areCeva) {
    if (!poateScrie) return null
    return (
      <>
        <ListRow
          avatar={false}
          leading={
            <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-control bg-surface-muted text-fg [&_svg]:size-5">
              <Scale />
            </span>
          }
          title="Cât estimezi anul acesta?"
          detail={situatie.propunere ? `Anul trecut: ${formatNumber(situatie.propunere.kg, 0)} kg, cu plantele de acum` : 'În kg sau pe plantă'}
          onClick={deschide}
          aria-label={`Cât estimezi în ${situatie.an}?`}
        />
        {foaieEstimare}
      </>
    )
  }

  const ritm = progres ? textRitm(progres) : null
  return (
    <>
      <section aria-label={`Estimarea pe ${situatie.an}`} data-estimare className="space-y-2 rounded-box border border-border bg-surface p-3.5">
        {progres ? (
          <>
            <p className={cn('font-bold text-fg', kitText.base)}>{textProgres(progres)}</p>
            <ProgressBar value={progres.recoltat} max={progres.estimat} aria-label="Recoltat din estimare" />
            {ritm ? <p className={cn('text-fg-muted', kitText.secondary)}>{ritm}</p> : null}
            {progres.zile !== null ? <p className={cn('text-fg-subtle', kitText.helper)}>{FORMULA_RITM}</p> : null}
          </>
        ) : total !== null ? (
          <p className={cn('font-bold text-fg', kitText.base)}>Estimat în {situatie.an}: ~{formatNumber(total, 0)} kg</p>
        ) : null}

        {lastari.map((rand) => (
          <p key={rand.lastar} className={cn('text-fg', kitText.secondary)}>
            <span className="font-semibold">{ETICHETA_LASTAR_RECOLTA[rand.lastar]}:</span>{' '}
            {rand.progres ? textProgres(rand.progres) : `estimat ~${formatNumber(rand.estimat, 0)} kg`}
          </p>
        ))}
        {lastari.length > 0 && !situatie.toamna && vedeRecoltari ? (
          <p className={cn('text-fg-muted', kitText.helper)}>Pune ziua recoltei de toamnă ca să vezi progresul pe lăstari.</p>
        ) : null}

        {poateScrie ? (
          <div className="flex justify-end">
            <Button type="button" variant="quiet" size="touch" onClick={deschide} aria-label="Schimbă estimarea">
              Schimbă
            </Button>
          </div>
        ) : null}
      </section>
      {foaieEstimare}
    </>
  )
}
