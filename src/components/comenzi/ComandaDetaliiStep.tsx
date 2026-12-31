'use client'

import { useEffect, useRef, useState } from 'react'
import { Flag } from 'lucide-react'

import {
  BigInput,
  BigTextarea,
  Button,
  CalendarPanel,
  KgField,
  Notice,
  StepFormTitle,
  SummaryList,
  SummaryRow,
  Tile,
  TileGroup,
  ToggleRow,
  addDaysIso,
  kitTextAdaptiv as kitText,
  parseDecimal,
  adaptiv,
} from '@/components/kit'
import { CANTITATI_KG } from '@/lib/comenzi/day-view'
import { dataLaFinal, formatKg, formatLei, formatLeiKg, formatNumber, weekdayDateRo } from '@/lib/format-ro'
import type { ComandaOrderKind } from '@/lib/supabase/queries/comenzi'
import { cn } from '@/lib/utils'
import { PRET_SE_INCARCA } from '@/lib/pret-standard'
import { pretAcceptat, textSigur, type PraguriPret, type TextSigur } from '@/lib/bani/pret-verificare'
import { ETICHETA_FEL_FARA_BANI, EXPLICATIE_FEL_FARA_BANI, FELURI_FARA_BANI, esteFelFaraBani } from '@/lib/vanzari/fara-pret'

import { AvertismentPret } from './AvertismentPret'

export type ComandaChoiceKey = 'cantitate' | 'data' | 'adresa' | 'pret' | 'nota'

export const COMANDA_CHOICE_LABEL: Record<ComandaChoiceKey, string> = {
  cantitate: 'Cantitate',
  data: 'Data livrării',
  adresa: 'Adresă',
  pret: 'Preț',
  nota: 'Notă',
}

/** `undefined` = nimic ales încă; `null` = „Fără dată”. */
export type ComandaDateValue = string | null | undefined

const QTY_OTHER = 'alta'
const DATE_OTHER = 'alta-zi'
const DATE_NONE = 'fara-data'

function SectionLabel({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className={cn('px-1 font-bold text-fg-muted', kitText.secondary)}>
      {children}
    </h3>
  )
}

// ─── Pasul 2: detaliile ────────────────────────────────────────────────────────

export interface ComandaDetaliiStepProps {
  clientName: string
  todayIso: string
  /** `null` = nimic ales. */
  cantitateKg: number | null
  onCantitate: (kg: number) => void
  date: ComandaDateValue
  onDate: (date: string | null) => void
  adresa: string
  pretLeiKg: number
  /** Prețul standard încă nu a venit din Setări: se arată un schelet, nu prețul de rezervă. */
  pretSeIncarca?: boolean
  /** De unde vine prețul afișat. */
  pretSursa: 'negociat' | 'standard' | 'manual'
  orderKind: ComandaOrderKind
  /** „Sigur?” pentru prețul comenzii, cât nu e confirmat (`null` = prețul e în regulă sau confirmat). */
  avertismentPret?: TextSigur | null
  onConfirmaPret?: () => void
  nota: string
  /** `null` = comutatorul nu apare (coloana lipsește). */
  prioritara: boolean | null
  onPrioritara: (value: boolean) => void
  onOpenChoice: (choice: ComandaChoiceKey) => void
  saveError: string | null
  /** Culturile fermei, doar când are mai multe (promptul 31): comanda întreabă cultura. */
  culturi?: ReadonlyArray<{ value: string; label: string }>
  cultura?: string | null
  onCultura?: (cheie: string) => void
}

/** Cantitatea pe plăci (nimic preselectat), ziua livrării, adresa, prețul, nota și „Prioritară”. */
export function ComandaDetaliiStep({
  clientName,
  todayIso,
  cantitateKg,
  onCantitate,
  date,
  onDate,
  adresa,
  pretLeiKg,
  pretSeIncarca = false,
  pretSursa,
  orderKind,
  avertismentPret = null,
  onConfirmaPret,
  nota,
  prioritara,
  onPrioritara,
  onOpenChoice,
  saveError,
  culturi = [],
  cultura = null,
  onCultura,
}: ComandaDetaliiStepProps) {
  // Eroarea trebuie văzută și când conținutul pasului e derulat în jos.
  const errorRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (saveError) errorRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [saveError])

  const presetQty = cantitateKg !== null && (CANTITATI_KG as readonly number[]).includes(cantitateKg)
  const qtyValue = cantitateKg === null ? null : presetQty ? String(cantitateKg) : QTY_OTHER

  const maine = addDaysIso(todayIso, 1)
  const poimaine = addDaysIso(todayIso, 2)
  const presetDate = date === todayIso || date === maine || date === poimaine
  const dateValue = date === undefined ? null : date === null ? DATE_NONE : presetDate ? date : DATE_OTHER

  const zeroPrice = esteFelFaraBani(orderKind)
  const total = cantitateKg !== null && !zeroPrice && !pretSeIncarca && pretLeiKg > 0 ? cantitateKg * pretLeiKg : null
  const pretText = pretSeIncarca
    ? PRET_SE_INCARCA
    : esteFelFaraBani(orderKind)
    ? `${ETICHETA_FEL_FARA_BANI[orderKind]} · 0 lei`
    : pretLeiKg <= 0
    ? 'Scrie prețul'
    : // Scurt, ca să încapă lângă total la 390 px.
      `${formatLeiKg(pretLeiKg)}${pretSursa === 'negociat' ? ' · negociat' : pretSursa === 'standard' ? ' · standard' : ''}`

  return (
    <div className="space-y-3">
      <StepFormTitle>
        <span className="block truncate">{clientName}</span>
      </StepFormTitle>

      {saveError ? (
        <div ref={errorRef}>
          <Notice tone="danger" title="Comanda nu s-a salvat">
            {saveError}
          </Notice>
        </div>
      ) : null}

      {culturi.length > 1 && onCultura ? (
        <section className="space-y-2">
          <SectionLabel id="comanda-cultura">Ce cultură?</SectionLabel>
          <TileGroup
            type="single"
            columns={culturi.length === 2 ? 2 : 3}
            value={cultura}
            onValueChange={(value) => value && onCultura(value)}
            aria-labelledby="comanda-cultura"
          >
            {culturi.map((item) => (
              <Tile key={item.value} size="sm" value={item.value} title={item.label} />
            ))}
          </TileGroup>
        </section>
      ) : null}

      <section className="space-y-2">
        <SectionLabel id="comanda-cantitate">Câte kilograme?</SectionLabel>
        <TileGroup
          type="single"
          columns={4}
          value={qtyValue}
          onValueChange={() => undefined}
          aria-labelledby="comanda-cantitate"
        >
          {CANTITATI_KG.map((kg) => (
            <Tile key={kg} size="sm" value={String(kg)} title={`${kg} kg`} onClick={() => onCantitate(kg)} />
          ))}
          <Tile
            size="sm"
            value={QTY_OTHER}
            dashed={qtyValue !== QTY_OTHER}
            title={qtyValue === QTY_OTHER && cantitateKg !== null ? formatKg(cantitateKg) : 'Alta'}
            aria-label={
              qtyValue === QTY_OTHER && cantitateKg !== null ? `Altă cantitate: ${formatKg(cantitateKg)}. Schimbă` : 'Altă cantitate'
            }
            onClick={() => onOpenChoice('cantitate')}
          />
        </TileGroup>
      </section>

      <section className="space-y-2">
        <SectionLabel id="comanda-data">Când livrezi?</SectionLabel>
        <TileGroup type="single" columns={3} value={dateValue} onValueChange={() => undefined} aria-labelledby="comanda-data">
          <Tile size="sm" value={todayIso} title="Azi" onClick={() => onDate(todayIso)} />
          <Tile size="sm" value={maine} title="Mâine" onClick={() => onDate(maine)} />
          <Tile size="sm" value={poimaine} title="Poimâine" onClick={() => onDate(poimaine)} />
          <Tile
            size="sm"
            value={DATE_OTHER}
            title={dateValue === DATE_OTHER && date ? weekdayDateRo(date) : 'Altă zi'}
            aria-label={dateValue === DATE_OTHER && date ? `Altă zi: ${dataLaFinal(date)}. Schimbă` : 'Altă zi'}
            onClick={() => onOpenChoice('data')}
          />
          <Tile size="sm" value={DATE_NONE} title="Fără dată" className="col-span-2" onClick={() => onDate(null)} />
        </TileGroup>
      </section>

      <SummaryList>
        <SummaryRow
          label="Adresă de livrare"
          value={adresa.trim() || 'Fără adresă'}
          onChange={() => onOpenChoice('adresa')}
          changeLabel={adresa.trim() ? 'Schimbă' : 'Adaugă'}
        />
        <SummaryRow
          label="Preț"
          value={pretText}
          amount={total !== null ? formatLei(total) : undefined}
          onChange={() => onOpenChoice('pret')}
        />
        <SummaryRow
          label="Notă pentru livrare"
          value={nota.trim() || 'Fără notă'}
          onChange={() => onOpenChoice('nota')}
          changeLabel={nota.trim() ? 'Schimbă' : 'Adaugă'}
        />
      </SummaryList>

      {avertismentPret && onConfirmaPret ? (
        <AvertismentPret text={avertismentPret} confirmat={false} onConfirma={onConfirmaPret} />
      ) : null}

      {prioritara !== null ? (
        <ToggleRow
          tone="warning"
          icon={<Flag />}
          title="Prioritară"
          subtitle={date ? 'Prima în listă și la „Pune în livrare azi”.' : 'Alege întâi ziua livrării.'}
          checked={prioritara && Boolean(date)}
          disabled={!date}
          onCheckedChange={onPrioritara}
        />
      ) : null}
    </div>
  )
}

// ─── Alegerile pasului (țin locul conținutului, nu se deschid peste formular) ──

export interface ComandaChoiceProps {
  choice: Exclude<ComandaChoiceKey, 'cantitate'>
  todayIso: string
  date: ComandaDateValue
  onDate: (date: string) => void
  adresa: string
  /** Adresa din fișa clientului, dacă diferă de cea scrisă pe comandă. */
  adresaClient: string | null
  onAdresa: (adresa: string) => void
  pretLeiKg: number
  pretStandard: number
  pretNegociat: number | null
  orderKind: ComandaOrderKind
  /** `confirmat` = prețul ciudat confirmat cu „Da, e corect” (`null` = nimic de confirmat). */
  onPret: (value: { pret: number; orderKind: ComandaOrderKind; confirmat: number | null }) => void
  /** Pragurile „Sigur?” (promptul 38-financiar, §1). */
  praguri: PraguriPret
  /** Prețul deja confirmat pe această comandă. */
  pretConfirmat: number | null
  /** „Pierdere” se poate alege (migrarea 20261212100000 aplicată). */
  cuPierdere: boolean
  nota: string
  onNota: (nota: string) => void
}

export function ComandaChoice(props: ComandaChoiceProps) {
  switch (props.choice) {
    case 'data':
      return (
        <div className="space-y-4">
          <StepFormTitle>În ce zi livrezi?</StepFormTitle>
          <CalendarPanel value={props.date ?? null} onChange={props.onDate} min={props.todayIso} />
        </div>
      )
    case 'adresa':
      return (
        <TextChoice
          title="Unde livrezi?"
          label="Adresă de livrare"
          placeholder="ex. Str. Vișinilor 10, Burdujeni"
          initial={props.adresa}
          suggestion={
            props.adresaClient && props.adresaClient.trim() !== props.adresa.trim()
              ? { label: 'Adresa din fișa clientului', value: props.adresaClient.trim() }
              : null
          }
          onDone={props.onAdresa}
        />
      )
    case 'nota':
      return (
        <TextChoice
          title="Notă pentru livrare"
          label="Notă (opțional)"
          placeholder="ex. sună înainte, lasă la poartă"
          initial={props.nota}
          suggestion={null}
          onDone={props.onNota}
        />
      )
    case 'pret':
      return <PretChoice {...props} />
  }
}

function TextChoice({
  title,
  label,
  placeholder,
  initial,
  suggestion,
  onDone,
}: {
  title: string
  label: string
  placeholder: string
  initial: string
  suggestion: { label: string; value: string } | null
  onDone: (text: string) => void
}) {
  const [text, setText] = useState(initial)
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        onDone(text.trim())
      }}
    >
      <StepFormTitle>{title}</StepFormTitle>
      <BigTextarea
        label={label}
        autoFocus
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={3}
        maxLength={500}
        placeholder={placeholder}
      />
      {suggestion ? (
        <Button type="button" variant="neutral" size="touch" className={cn('h-auto min-h-touch w-full justify-start whitespace-normal py-2 text-left', adaptiv.control)} onClick={() => setText(suggestion.value)}>
          <span className="flex min-w-0 flex-col">
            <span className={cn('font-medium text-fg-muted', kitText.helper)}>{suggestion.label}</span>
            <span className="break-words">{suggestion.value}</span>
          </span>
        </Button>
      ) : null}
      {/* Sub câmp, nu în zona de jos: acolo l-ar acoperi tastatura telefonului. */}
      <Button type="submit" variant="primary" size="touch-lg" className="w-full">
        Gata
      </Button>
    </form>
  )
}

function PretChoice({ pretLeiKg, pretStandard, pretNegociat, orderKind, onPret, praguri, pretConfirmat, cuPierdere }: ComandaChoiceProps) {
  const [text, setText] = useState(orderKind === 'manual' && pretLeiKg > 0 ? formatNumber(pretLeiKg) : '')
  const [kind, setKind] = useState<ComandaOrderKind>(orderKind)
  // „Fără bani…” e o alegere ascunsă: implicit comanda e o vânzare, cu preț (promptul 38-financiar, §1).
  const [faraBani, setFaraBani] = useState(orderKind !== 'manual')
  const [confirmat, setConfirmat] = useState<number | null>(pretConfirmat)
  const parsed = parseDecimal(text)
  const esteVanzare = !faraBani || kind === 'manual'
  const pretValid = parsed !== null && parsed > 0
  const avertisment = esteVanzare && pretValid ? textSigur(parsed, praguri) : null
  const acceptat = esteVanzare ? pretAcceptat(parsed, praguri, confirmat) : true
  const valid = esteVanzare ? pretValid && acceptat : esteFelFaraBani(kind)
  const feluri = FELURI_FARA_BANI.filter((fel) => fel !== 'pierdere' || cuPierdere || orderKind === 'pierdere')

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid) return
        if (esteVanzare) onPret({ pret: parsed ?? 0, orderKind: 'manual', confirmat: avertisment ? parsed : null })
        else onPret({ pret: 0, orderKind: kind, confirmat: null })
      }}
    >
      <StepFormTitle>{faraBani ? 'De ce fără bani?' : 'Cu ce preț?'}</StepFormTitle>

      {!faraBani ? (
        <>
          <BigInput
            label="Preț (lei pe kilogram)"
            value={text}
            onChange={(event) => setText(event.target.value)}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            unit="lei/kg"
            error={text.trim() !== '' && !pretValid ? 'Scrie prețul cu cifre, de exemplu 12,50.' : undefined}
          />
          <div className="flex flex-wrap gap-2">
            {pretStandard > 0 ? (
              <Button type="button" variant="neutral" size="touch" onClick={() => setText(formatNumber(pretStandard))}>
                Standard: {formatLeiKg(pretStandard)}
              </Button>
            ) : null}
            {pretNegociat !== null ? (
              <Button type="button" variant="neutral" size="touch" onClick={() => setText(formatNumber(pretNegociat))}>
                Negociat: {formatLeiKg(pretNegociat)}
              </Button>
            ) : null}
          </div>
          <AvertismentPret
            text={avertisment}
            confirmat={acceptat && avertisment !== null}
            onConfirma={() => setConfirmat(parsed)}
          />
          <Button
            type="button"
            variant="quiet"
            size="touch"
            onClick={() => {
              setFaraBani(true)
              setKind(orderKind !== 'manual' ? orderKind : 'cadou')
            }}
          >
            Fără bani…
          </Button>
        </>
      ) : (
        <>
          <TileGroup
            type="single"
            columns={2}
            className="grid-cols-1"
            value={kind}
            onValueChange={(value) => setKind((value as ComandaOrderKind | null) ?? 'cadou')}
            aria-label="De ce fără bani"
          >
            {feluri.map((fel) => (
              <Tile key={fel} size="sm" value={fel} title={ETICHETA_FEL_FARA_BANI[fel]} subtitle={EXPLICATIE_FEL_FARA_BANI[fel]} />
            ))}
          </TileGroup>
          <Button
            type="button"
            variant="quiet"
            size="touch"
            onClick={() => {
              setFaraBani(false)
              setKind('manual')
            }}
          >
            E o vânzare, scriu prețul
          </Button>
        </>
      )}

      <Button type="submit" variant="primary" size="touch-lg" className="w-full" disabled={!valid}>
        Gata
      </Button>
    </form>
  )
}

// ─── Altă cantitate: câmp de kg + tastatura din aplicație (în `dock`) ──────────

export function ComandaCantitateChoice({ value, active }: { value: string; active: boolean }) {
  return (
    <div className="space-y-4">
      <StepFormTitle>Câte kilograme?</StepFormTitle>
      <KgField label="Cantitate" value={value} active={active} onActivate={() => undefined} />
    </div>
  )
}
