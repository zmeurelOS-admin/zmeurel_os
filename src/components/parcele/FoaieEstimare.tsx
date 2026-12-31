'use client'

/**
 * Foaia „Cât estimezi anul acesta?” (promptul 44, §1): kg pe plantă și total kg legate, pe toată parcela sau pe
 * lăstari, propunerea din anul trecut (doar un buton care completează câmpul), ziua recoltei de toamnă și plantele
 * anului trecut. Câmpurile pornesc goale sau cu ce s-a salvat deja; nimic nu se salvează fără „Salvează”.
 */
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { BigInput, BottomSheet, Button, CalendarPanel, Notice, Segments, formatDecimal, parseDecimal, kitTextAdaptiv as kitText, longDayRo } from '@/components/kit'
import { sanitizeDecimalInput } from '@/components/kit/lib/number'
import { formatNumber } from '@/lib/format-ro'
import {
  areEstimare,
  ETICHETA_LASTAR_RECOLTA,
  kgDinPlanta,
  kgPePlanta,
  type LastarRecolta,
  type Propunere,
  type SituatieEstimare,
} from '@/lib/parcele/estimare'
import type { ModLastari } from '@/lib/parcele/lastari'
import { queryKeys } from '@/lib/query-keys'
import { salveazaEstimare, type PatchEstimare } from '@/lib/supabase/queries/estimari'
import { dataScurtaAnaliza } from '@/lib/analize/lista'
import { toast } from '@/lib/ui/toast'
import { cn } from '@/lib/utils'
import { textEroare } from '@/lib/ui/text-eroare'

type Cheie = 'total' | LastarRecolta
type Vedere = { tip: 'estimare' } | { tip: 'toamna'; an: number } | { tip: 'plante' }

const textKg = (value: number | null | undefined) => (value ? formatDecimal(Number(value)) : '')

function initial(situatie: SituatieEstimare): Record<Cheie, string> {
  return {
    total: textKg(situatie.estimare?.estimare_kg),
    an2: textKg(situatie.estimare?.estimare_kg_an2),
    an1: textKg(situatie.estimare?.estimare_kg_an1),
  }
}

export function FoaieEstimare({
  open,
  onOpenChange,
  parcela,
  situatie,
  mod,
  vederePornire = 'estimare',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  parcela: { id: string; nr_plante?: number | null }
  situatie: SituatieEstimare
  mod: ModLastari | null
  vederePornire?: 'estimare' | 'toamna'
}) {
  const queryClient = useQueryClient()
  const plante = Number(parcela.nr_plante) > 0 ? Number(parcela.nr_plante) : null
  const areLastari = mod === 'an1_an2'
  const peLastariSalvat = Boolean(situatie.estimare?.estimare_kg_an2 || situatie.estimare?.estimare_kg_an1)

  const [vedere, setVedere] = useState<Vedere>(vederePornire === 'toamna' ? { tip: 'toamna', an: situatie.an } : { tip: 'estimare' })
  const [peLastari, setPeLastari] = useState(areLastari && peLastariSalvat)
  const [kg, setKg] = useState<Record<Cheie, string>>(() => initial(situatie))
  /** Ce scrie omul la „kg pe plantă” cât scrie (altfel se calculează din total). */
  const [scrisPePlanta, setScrisPePlanta] = useState<{ cheie: Cheie; text: string } | null>(null)
  const [ziToamna, setZiToamna] = useState<string | null>(vederePornire === 'toamna' ? (situatie.toamna?.zi ?? null) : null)
  const [planteText, setPlanteText] = useState('')
  const [busy, setBusy] = useState(false)

  const salveaza = async (an: number, patch: PatchEstimare, mesaj: string): Promise<boolean> => {
    if (busy) return false
    setBusy(true)
    try {
      await salveazaEstimare(parcela.id, an, patch)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.estimari }),
        queryClient.invalidateQueries({ queryKey: queryKeys.profitAni }),
      ])
      toast.success(mesaj)
      return true
    } catch (error) {
      toast.error(textEroare(error, 'Nu s-a salvat.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const total = parseDecimal(kg.total)
  const an2 = parseDecimal(kg.an2)
  const an1 = parseDecimal(kg.an1)
  const poateSalva = peLastari ? Boolean((an2 && an2 > 0) || (an1 && an1 > 0)) : Boolean(total && total > 0)

  const salveazaEstimarea = async () => {
    const pozitiv = (value: number | null) => (value && value > 0 ? value : null)
    const ok = await salveaza(
      situatie.an,
      {
        estimare_kg: peLastari ? null : pozitiv(total),
        estimare_kg_an2: peLastari ? pozitiv(an2) : null,
        estimare_kg_an1: peLastari ? pozitiv(an1) : null,
        nr_plante_sezon: plante,
      },
      'Estimarea e salvată.',
    )
    if (ok) onOpenChange(false)
  }

  const sterge = async () => {
    const ok = await salveaza(situatie.an, { estimare_kg: null, estimare_kg_an2: null, estimare_kg_an1: null }, 'Estimarea e ștearsă.')
    if (ok) onOpenChange(false)
  }

  const scrieTotal = (cheie: Cheie, text: string) => {
    setScrisPePlanta(null)
    setKg((vechi) => ({ ...vechi, [cheie]: sanitizeDecimalInput(text) }))
  }
  const scriePePlanta = (cheie: Cheie, text: string) => {
    const curat = sanitizeDecimalInput(text)
    setScrisPePlanta({ cheie, text: curat })
    setKg((vechi) => ({ ...vechi, [cheie]: textKg(kgDinPlanta(parseDecimal(curat), plante)) }))
  }
  const textPePlanta = (cheie: Cheie) =>
    scrisPePlanta?.cheie === cheie ? scrisPePlanta.text : formatDecimal(kgPePlanta(parseDecimal(kg[cheie]), plante))

  const campuri = (cheie: Cheie, propunere: Propunere | null | undefined, eticheta?: string) => (
    <fieldset className="space-y-2" key={cheie}>
      {eticheta ? <legend className={cn('pb-1 font-bold text-fg', kitText.secondary)}>{eticheta}</legend> : null}
      <div className={cn('grid gap-3', plante ? 'grid-cols-2' : 'grid-cols-1')}>
        {plante ? (
          <BigInput
            label="kg pe plantă"
            inputMode="decimal"
            autoComplete="off"
            unit="kg"
            aria-label={eticheta ? `kg pe plantă, ${eticheta}` : 'kg pe plantă'}
            value={textPePlanta(cheie)}
            onChange={(event) => scriePePlanta(cheie, event.target.value)}
          />
        ) : null}
        <BigInput
          label="total kg"
          inputMode="decimal"
          autoComplete="off"
          unit="kg"
          aria-label={eticheta ? `total kg, ${eticheta}` : 'total kg'}
          value={kg[cheie]}
          onChange={(event) => scrieTotal(cheie, event.target.value)}
        />
      </div>
      {propunere ? (
        <div className="space-y-1">
          <p className={cn('text-fg-muted', kitText.secondary)}>
            În {situatie.anTrecut.an} ai cules
            {propunere.kgPePlanta !== null ? ` ${formatNumber(propunere.kgPePlanta)} kg pe plantă` : ` ${formatNumber(propunere.kg)} kg`}
            {propunere.cuPlanteDeAzi ? `, socotit cu plantele de azi (${formatNumber(propunere.planteAnTrecut ?? 0, 0)})` : ''}.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="neutral" size="touch" onClick={() => scrieTotal(cheie, formatDecimal(propunere.kg))}>
              Folosește {formatNumber(propunere.kg)} kg
            </Button>
            {propunere.planteAnTrecut !== null ? (
              <Button
                type="button"
                variant="quiet"
                size="touch"
                onClick={() => {
                  setPlanteText(String(propunere.planteAnTrecut))
                  setVedere({ tip: 'plante' })
                }}
              >
                Plantele din {situatie.anTrecut.an}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </fieldset>
  )

  const deschideToamna = (an: number, zi: string | null) => {
    setZiToamna(zi)
    setVedere({ tip: 'toamna', an })
  }
  const randToamna = (an: number, zi: string | null) => (
    <div className="flex flex-wrap items-center justify-between gap-2" key={an}>
      <p className={cn('min-w-0 text-fg', kitText.secondary)}>
        <span className="font-semibold">Recolta de toamnă {an}:</span> {zi ? `din ${dataScurtaAnaliza(zi)}` : 'nu e pusă ziua'}
      </p>
      <Button type="button" variant="quiet" size="touch" onClick={() => deschideToamna(an, zi)} aria-label={`Schimbă ziua recoltei de toamnă din ${an}`}>
        {zi ? 'Schimbă' : 'Pune'}
      </Button>
    </div>
  )

  const { sugestie } = situatie.anTrecut

  if (vedere.tip === 'toamna') {
    return (
      <BottomSheet
        open={open}
        onOpenChange={onOpenChange}
        title={`Când a început recolta de toamnă ${vedere.an}?`}
        description="Ce s-a cules înainte de ziua asta e de pe lăstarii de an 2, din ziua asta de pe cei de an 1."
        footer={
          <div className="flex flex-col gap-2.5">
            <Button
              type="button"
              variant="primary"
              size="touch-lg"
              className="w-full"
              loading={busy}
              disabled={!ziToamna}
              onClick={() =>
                void salveaza(vedere.an, { data_recolta_an1: ziToamna }, 'Ziua e salvată.').then((ok) => ok && setVedere({ tip: 'estimare' }))
              }
            >
              {ziToamna ? `Salvează: ${longDayRo(ziToamna)}` : 'Alege ziua'}
            </Button>
            <Button
              type="button"
              variant="quiet"
              size="touch"
              className="w-full"
              disabled={busy}
              onClick={() => void salveaza(vedere.an, { data_recolta_an1: null }, 'Ziua e ștearsă.').then((ok) => ok && setVedere({ tip: 'estimare' }))}
            >
              Fără zi
            </Button>
            <Button type="button" variant="quiet" size="touch" className="w-full" disabled={busy} onClick={() => setVedere({ tip: 'estimare' })}>
              Înapoi
            </Button>
          </div>
        }
      >
        <CalendarPanel value={ziToamna} onChange={setZiToamna} min={`${vedere.an}-01-01`} max={`${vedere.an}-12-31`} shortcuts={false} />
      </BottomSheet>
    )
  }

  if (vedere.tip === 'plante') {
    const numar = Math.trunc(Number(planteText))
    return (
      <BottomSheet
        open={open}
        onOpenChange={onOpenChange}
        title={`Câte plante avea parcela în ${situatie.anTrecut.an}?`}
        description="Se ține minte doar pentru anul acela. Parcela rămâne cum e."
        footer={
          <div className="flex flex-col gap-2.5">
            <Button
              type="button"
              variant="primary"
              size="touch-lg"
              className="w-full"
              loading={busy}
              disabled={!(numar > 0)}
              onClick={() =>
                void salveaza(situatie.anTrecut.an, { nr_plante_sezon: numar }, 'Numărul e salvat.').then((ok) => ok && setVedere({ tip: 'estimare' }))
              }
            >
              Salvează
            </Button>
            <Button type="button" variant="quiet" size="touch" className="w-full" disabled={busy} onClick={() => setVedere({ tip: 'estimare' })}>
              Înapoi
            </Button>
          </div>
        }
      >
        <BigInput label="Plante" inputMode="numeric" autoComplete="off" value={planteText} onChange={(event) => setPlanteText(event.target.value.replace(/\D/g, ''))} />
      </BottomSheet>
    )
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Cât estimezi în ${situatie.an}?`}
      description="O cifră a ta, pe care o poți schimba oricând."
      footer={
        <div className="flex flex-col gap-2.5">
          <Button type="button" variant="primary" size="touch-lg" className="w-full" loading={busy} disabled={!poateSalva} onClick={() => void salveazaEstimarea()}>
            Salvează
          </Button>
          {areEstimare(situatie.estimare) ? (
            <Button type="button" variant="quiet" size="touch" className="w-full" disabled={busy} onClick={() => void sterge()}>
              Șterge estimarea
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="space-y-4">
        {areLastari ? (
          <Segments
            aria-label="Cum estimezi"
            value={peLastari ? 'lastari' : 'total'}
            onValueChange={(value) => {
              setScrisPePlanta(null)
              setPeLastari(value === 'lastari')
            }}
            options={[
              { value: 'total', label: 'Toată parcela' },
              { value: 'lastari', label: 'Pe lăstari' },
            ]}
          />
        ) : null}

        {peLastari ? (
          <>
            {campuri('an2', situatie.propunereLastari?.an2, ETICHETA_LASTAR_RECOLTA.an2)}
            {campuri('an1', situatie.propunereLastari?.an1, ETICHETA_LASTAR_RECOLTA.an1)}
          </>
        ) : (
          campuri('total', situatie.propunere)
        )}

        {!plante ? <p className={cn('text-fg-muted', kitText.helper)}>Pune numărul de plante pe parcelă ca să vezi și kg pe plantă.</p> : null}

        {areLastari && sugestie ? (
          <Notice
            tone="info"
            title={`În ${situatie.anTrecut.an}, recolta de toamnă a început pe ${dataScurtaAnaliza(sugestie.zi)}?`}
            action={
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="touch"
                  loading={busy}
                  onClick={() => void salveaza(situatie.anTrecut.an, { data_recolta_an1: sugestie.zi }, 'Ziua e salvată.')}
                >
                  Da
                </Button>
                <Button type="button" variant="neutral" size="touch" disabled={busy} onClick={() => deschideToamna(situatie.anTrecut.an, sugestie.zi)}>
                  Altă zi
                </Button>
              </div>
            }
          >
            Înainte de ea n-ai cules {sugestie.pauza} zile.
          </Notice>
        ) : null}

        {areLastari ? (
          <div className="space-y-1 border-t border-border pt-3">
            {randToamna(situatie.an, situatie.toamna?.zi ?? null)}
            {situatie.anTrecut.kg > 0 ? randToamna(situatie.anTrecut.an, situatie.anTrecut.toamna?.zi ?? null) : null}
          </div>
        ) : null}
      </div>
    </BottomSheet>
  )
}
