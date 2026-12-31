'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import {
  BigInput,
  Button,
  Notice,
  Segments,
  StepForm,
  StepFormTitle,
  SuccessScreen,
  SummaryList,
  SummaryRow,
  Tile,
  TileGroup,
  adaptiv,
  kitTextAdaptiv as kitText,
  parseDecimal,
  useStepForm,
} from '@/components/kit'
import {
  LUNI_LUNG,
  copiazaInainte,
  imparteAnual,
  modificareRegula,
  normalizeazaLuni,
  rezumatRegula,
  type ModRecurenta,
  type RandRecurent,
  type RegulaRecurenta,
} from '@/lib/cheltuieli/recurente'
import { CATEGORII_CHELTUIELI, resolveCheltuialaCategorie } from '@/lib/financial/categories'
import { formatLei } from '@/lib/format-ro'
import { queryKeys } from '@/lib/query-keys'
import { creeazaRegula, modificaRegula } from '@/lib/supabase/queries/cheltuieli-recurente'
import { cn } from '@/lib/utils'
import { textEroare } from '@/lib/ui/text-eroare'

import { CategorieIcon } from './CategorieIcon'

const STEPS = ['categorie', 'descriere', 'sume', 'rezumat'] as const

export interface CheltuialaRecurentaFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  todayIso: string
  /** Regula modificată; lipsă = regulă nouă. */
  editing?: RegulaRecurenta | null
  /** Lunile generate deja (pentru „N luni modificate de mână rămân cum sunt”). */
  randuri: readonly RandRecurent[]
}

interface Draft {
  categorie: string | null
  descriere: string
  furnizor: string
  mod: ModRecurenta
  /** Textul celor 12 câmpuri, cum le scrie omul. */
  luni: string[]
  anual: string
  an: number
}

const textSuma = (lei: number) => (lei > 0 ? String(lei).replace('.', ',') : '')

function draftDin(editing: RegulaRecurenta | null | undefined, an: number): Draft {
  if (!editing) {
    return { categorie: null, descriere: '', furnizor: '', mod: 'lunar', luni: Array.from({ length: 12 }, () => ''), anual: '', an }
  }
  return {
    categorie: resolveCheltuialaCategorie(editing.categorie),
    descriere: editing.descriere,
    furnizor: editing.furnizor ?? '',
    mod: editing.mod,
    luni: normalizeazaLuni(editing.valori_luni).map(textSuma),
    anual: editing.suma_anuala ? textSuma(editing.suma_anuala) : '',
    an: editing.an,
  }
}

/** Valorile pe luni din ce s-a scris (cele greșite = 0; `valid` spune dacă e ceva de corectat). */
function valoriDin(draft: Draft): { valori: number[]; valid: boolean } {
  if (draft.mod === 'anual') {
    const suma = parseDecimal(draft.anual)
    return { valori: imparteAnual(suma ?? 0), valid: suma !== null && suma > 0 }
  }
  let valid = true
  const valori = draft.luni.map((text) => {
    if (!text.trim()) return 0
    const lei = parseDecimal(text)
    if (lei === null || lei < 0) {
      valid = false
      return 0
    }
    return lei
  })
  return { valori: normalizeazaLuni(valori), valid }
}

/**
 * „Cheltuială recurentă” (promptul 38-financiar, §3): categoria, descrierea, sumele (pe lună sau pe an) și anul;
 * la salvare se scrie câte o cheltuială pe lună, pe ziua 1. Doar proprietarul.
 */
export function CheltuialaRecurentaForm({ open, onOpenChange, todayIso, editing, randuri }: CheltuialaRecurentaFormProps) {
  const queryClient = useQueryClient()
  const anCurent = Number(todayIso.slice(0, 4)) || new Date().getFullYear()
  const form = useStepForm({
    steps: STEPS,
    open,
    mode: editing ? 'edit' : 'create',
    initialStep: editing ? 'sume' : undefined,
    analytics: { moduleName: 'cheltuieli_recurente' },
  })

  const [draft, setDraft] = useState<Draft>(() => draftDin(editing, anCurent))
  const [ultimaLuna, setUltimaLuna] = useState<number | null>(null)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ titlu: string; detaliu: string } | null>(null)

  // Câmpurile pornesc de la zero la fiecare deschidere (cheie nouă); același rezultat dacă rulează de două ori.
  const [cheieVazuta, setCheieVazuta] = useState<string | null>(null)
  if (cheieVazuta !== form.clientSyncId) {
    setCheieVazuta(form.clientSyncId)
    setDraft(draftDin(editing, anCurent))
    setUltimaLuna(null)
    setConfirmingClose(false)
    setSaving(false)
    setSaveError(null)
    setSaved(null)
  }

  const { valori, valid } = valoriDin(draft)
  const rezumat = rezumatRegula(valori)
  const descriereOk = draft.descriere.trim().length >= 2
  const canSave = Boolean(draft.categorie) && descriereOk && valid && rezumat.luni > 0 && !saving

  const regulaNoua = (id: string): RegulaRecurenta => ({
    id,
    categorie: draft.categorie ?? '',
    descriere: draft.descriere.trim(),
    furnizor: draft.furnizor.trim() || null,
    an: draft.an,
    mod: draft.mod,
    valori_luni: valori,
    suma_anuala: draft.mod === 'anual' ? (parseDecimal(draft.anual) ?? 0) : null,
  })
  const previzualizare = editing ? modificareRegula(editing, regulaNoua(editing.id), randuri) : null

  const dirty =
    !saved &&
    (editing
      ? JSON.stringify(draftDin(editing, anCurent)) !== JSON.stringify(draft)
      : Boolean(draft.categorie || draft.descriere.trim() || draft.anual.trim() || draft.luni.some((text) => text.trim())))

  const closeGuard = () => {
    if (!dirty || saving) return false
    setConfirmingClose(true)
    return true
  }

  const save = async () => {
    if (!canSave || !draft.categorie) return
    setSaving(true)
    setSaveError(null)
    try {
      const input = {
        categorie: draft.categorie,
        descriere: draft.descriere.trim(),
        furnizor: draft.furnizor.trim() || null,
        an: draft.an,
        mod: draft.mod,
        valori_luni: valori,
        suma_anuala: draft.mod === 'anual' ? (parseDecimal(draft.anual) ?? 0) : null,
      }
      const luni = `${rezumat.luni} ${rezumat.luni === 1 ? 'cheltuială' : 'cheltuieli'}`
      if (editing) {
        const plan = await modificaRegula(editing, input, randuri)
        const deMana = plan.deMana.length
        setSaved({
          titlu: 'Modificat',
          detaliu: `${input.descriere} · ${formatLei(rezumat.total)} în ${input.an}.${
            deMana > 0 ? ` ${deMana === 1 ? 'O lună modificată de mână a rămas' : `${deMana} luni modificate de mână au rămas`} cum era.` : ''
          }`,
        })
      } else {
        await creeazaRegula(form.clientSyncId, input)
        setSaved({ titlu: 'Salvat', detaliu: `${input.descriere} · ${luni}, ${formatLei(rezumat.total)} în ${input.an}` })
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.cheltuieli })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      form.markSuccess({ mod: draft.mod, luni: rezumat.luni })
    } catch (cause) {
      form.markFailed()
      setSaveError(textEroare(cause, 'Nu s-a salvat. Încearcă din nou.'))
    } finally {
      setSaving(false)
    }
  }

  const close = () => onOpenChange(false)

  const continutCategorie = (
    <div className="space-y-4">
      <StepFormTitle>Ce plătești în fiecare lună?</StepFormTitle>
      <TileGroup type="single" value={draft.categorie} onValueChange={() => undefined} aria-label="Categorie">
        {CATEGORII_CHELTUIELI.map((categorie) => (
          <Tile
            key={categorie}
            value={categorie}
            leading={<CategorieIcon kind="cheltuiala" categorie={categorie} />}
            title={categorie}
            onClick={() => {
              setDraft((previous) => ({ ...previous, categorie }))
              form.next()
            }}
          />
        ))}
      </TileGroup>
    </div>
  )

  const continutDescriere = (
    <div className="space-y-4">
      <StepFormTitle>Cum o numești?</StepFormTitle>
      <BigInput
        label="Descriere"
        value={draft.descriere}
        onChange={(event) => setDraft((previous) => ({ ...previous, descriere: event.target.value }))}
        placeholder="ex. Motorină livrări"
        autoComplete="off"
        hint="Obligatorie. Apare la fiecare lună."
        error={draft.descriere.trim() && !descriereOk ? 'Scrie cel puțin două litere.' : undefined}
      />
      <BigInput
        label="Furnizor (opțional)"
        value={draft.furnizor}
        onChange={(event) => setDraft((previous) => ({ ...previous, furnizor: event.target.value }))}
        placeholder="ex. Petrom"
        autoComplete="off"
      />
    </div>
  )

  const luniUrmatoare = ultimaLuna !== null && ultimaLuna < 11 && Boolean(draft.luni[ultimaLuna]?.trim())
  const continutSume = (
    <div className="space-y-4">
      <StepFormTitle>Cât plătești?</StepFormTitle>
      <Segments<ModRecurenta>
        aria-label="Cum scrii suma"
        value={draft.mod}
        onValueChange={(mod) => setDraft((previous) => ({ ...previous, mod }))}
        options={[
          { value: 'lunar', label: 'Sumă pe lună' },
          { value: 'anual', label: 'Sumă pe an' },
        ]}
      />
      <Segments<string>
        aria-label="Anul"
        value={String(draft.an)}
        onValueChange={(an) => setDraft((previous) => ({ ...previous, an: Number(an) }))}
        options={[anCurent - 1, anCurent, anCurent + 1].map((an) => ({ value: String(an), label: String(an) }))}
      />
      {draft.mod === 'anual' ? (
        <>
          <BigInput
            label="Suma pe an (lei)"
            value={draft.anual}
            onChange={(event) => setDraft((previous) => ({ ...previous, anual: event.target.value }))}
            inputMode="decimal"
            autoComplete="off"
            placeholder="ex. 1000"
            error={draft.anual.trim() && !valid ? 'Scrie suma cu cifre, de exemplu 1000.' : undefined}
          />
          {rezumat.total > 0 ? (
            <p className={cn('px-1 text-fg-muted', kitText.secondary)}>
              {formatLei(valori[0])} pe lună
              {valori[11] !== valori[0] ? `, în decembrie ${formatLei(valori[11])}` : ''}: totalul iese exact {formatLei(rezumat.total)}.
            </p>
          ) : null}
        </>
      ) : (
        <div className={cn('space-y-3', adaptiv.luniGrila)}>
          <p className={cn('px-1 text-fg-muted', kitText.secondary, adaptiv.luniNota)}>Lunile goale nu se trec. Sumele pot fi diferite de la o lună la alta.</p>
          {LUNI_LUNG.map((nume, index) => (
            <div key={nume} className="space-y-2">
              <BigInput
                label={`${nume.charAt(0).toUpperCase()}${nume.slice(1)} (lei)`}
                value={draft.luni[index]}
                onChange={(event) => {
                  const text = event.target.value
                  setUltimaLuna(index)
                  setDraft((previous) => ({ ...previous, luni: previous.luni.map((valoare, luna) => (luna === index ? text : valoare)) }))
                }}
                inputMode="decimal"
                autoComplete="off"
                error={draft.luni[index].trim() && (parseDecimal(draft.luni[index]) ?? -1) < 0 ? 'Scrie suma cu cifre.' : undefined}
              />
              {luniUrmatoare && ultimaLuna === index ? (
                <Button
                  type="button"
                  variant="quiet"
                  size="touch"
                  className="w-full"
                  onClick={() => {
                    const copiate = copiazaInainte(
                      draft.luni.map((text) => parseDecimal(text) ?? 0),
                      index,
                    )
                    setDraft((previous) => ({
                      ...previous,
                      luni: previous.luni.map((text, luna) => (luna > index ? textSuma(copiate[luna]) : text)),
                    }))
                    setUltimaLuna(null)
                  }}
                >
                  La fel în lunile următoare
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  )

  const continutRezumat = (
    <div className="space-y-4">
      <StepFormTitle>{editing ? 'Ce se schimbă' : 'Verifică'}</StepFormTitle>
      <SummaryList>
        <SummaryRow label="Categorie" value={draft.categorie ?? '—'} onChange={() => form.goTo('categorie')} />
        <SummaryRow label="Descriere" value={draft.descriere.trim() || '—'} onChange={() => form.goTo('descriere')} />
        {draft.furnizor.trim() ? <SummaryRow label="Furnizor" value={draft.furnizor.trim()} /> : null}
        <SummaryRow
          label={`Anul ${draft.an}`}
          value={`${rezumat.luni} ${rezumat.luni === 1 ? 'cheltuială' : 'cheltuieli'} · ${formatLei(rezumat.total)}`}
          onChange={() => form.goTo('sume')}
        />
      </SummaryList>
      <ul className={cn('grid grid-cols-2 gap-x-4 gap-y-1 px-1 text-fg', kitText.secondary)} aria-label="Sumele pe luni">
        {LUNI_LUNG.map((nume, index) => (
          <li key={nume} className={cn('flex min-w-0 flex-wrap gap-x-2', valori[index] > 0 ? null : 'text-fg-muted')}>
            <span>{nume}</span>
            <span className="ml-auto whitespace-nowrap font-semibold">{valori[index] > 0 ? formatLei(valori[index]) : '—'}</span>
          </li>
        ))}
      </ul>
      <p className={cn('px-1 text-fg-muted', kitText.secondary)}>
        Câte o cheltuială pe 1 ale lunii. Fiecare lună se poate schimba apoi separat, din lista cheltuielilor.
      </p>
      {previzualizare && previzualizare.deMana.length > 0 ? (
        <Notice tone="info" title={previzualizare.deMana.length === 1 ? 'O lună modificată de mână rămâne cum e' : `${previzualizare.deMana.length} luni modificate de mână rămân cum sunt`}>
          {previzualizare.deMana.map((luna) => LUNI_LUNG[luna - 1]).join(', ')}
        </Notice>
      ) : null}
      {saveError ? (
        <Notice tone="danger" title="Nu s-a salvat">
          {saveError}
        </Notice>
      ) : null}
    </div>
  )

  const continutConfirmare = (
    <div className="space-y-4">
      <StepFormTitle>Renunți?</StepFormTitle>
      <p className={cn('text-fg', kitText.base)}>Ce ai scris nu se salvează.</p>
      <Button type="button" variant="danger" size="touch-lg" className="w-full" onClick={close}>
        Renunț
      </Button>
      <Button type="button" variant="neutral" size="touch-lg" className="w-full" onClick={() => setConfirmingClose(false)}>
        Continui
      </Button>
    </div>
  )

  const salvare = {
    primary: {
      label: saving ? 'Se salvează…' : editing ? 'Salvează modificările' : rezumat.total > 0 ? `Salvează ${formatLei(rezumat.total)}` : 'Salvează',
      onClick: () => void save(),
      loading: saving,
      disabled: !canSave,
    },
  }
  const footer =
    form.stepKey === 'categorie'
      ? null
      : form.stepKey === 'rezumat'
        ? salvare
        : {
            primary: {
              label: 'Mai departe',
              onClick: () => form.next(),
              disabled: form.stepKey === 'descriere' ? !descriereOk : !valid || rezumat.luni === 0,
            },
          }

  const content = confirmingClose
    ? continutConfirmare
    : form.stepKey === 'categorie'
      ? continutCategorie
      : form.stepKey === 'descriere'
        ? continutDescriere
        : form.stepKey === 'sume'
          ? continutSume
          : continutRezumat

  return (
    <StepForm
      form={form}
      open={open}
      onOpenChange={onOpenChange}
      closeGuard={closeGuard}
      title={editing ? 'Modifică cheltuiala recurentă' : 'Cheltuială recurentă'}
      description="Categoria, descrierea, suma pe fiecare lună (sau pe an) și anul."
      stepLabel={confirmingClose ? 'Nesalvat' : undefined}
      onBack={() => {
        if (!confirmingClose) return false
        setConfirmingClose(false)
        return true
      }}
      footer={confirmingClose ? null : footer}
      sectiuni={
        confirmingClose
          ? undefined
          : [
              { key: 'categorie', titlu: 'Categoria', gata: Boolean(draft.categorie), continut: continutCategorie },
              { key: 'descriere', titlu: 'Descrierea', gata: descriereOk, continut: continutDescriere },
              { key: 'sume', titlu: 'Sumele', gata: valid && rezumat.luni > 0, continut: continutSume },
              { key: 'rezumat', titlu: 'Rezumatul', gata: canSave, continut: continutRezumat },
            ]
      }
      salvare={confirmingClose ? null : salvare}
      success={
        saved ? <SuccessScreen title={saved.titlu} description={saved.detaliu} primaryAction={{ label: 'Gata', onClick: close }} /> : undefined
      }
    >
      {content}
    </StepForm>
  )
}
