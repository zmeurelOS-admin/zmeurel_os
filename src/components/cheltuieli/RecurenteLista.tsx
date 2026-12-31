'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Repeat, Trash2 } from 'lucide-react'

import { BottomSheet, Button, EmptyState, ListRow, Notice, SummaryList, SummaryRow, adaptiv, kitTextAdaptiv as kitText } from '@/components/kit'
import {
  LUNI_LUNG,
  descriereScurta,
  stergereRegula,
  totalRegula,
  valoriRegula,
  type RandRecurent,
  type RegulaRecurenta,
} from '@/lib/cheltuieli/recurente'
import { resolveCheltuialaCategorie } from '@/lib/financial/categories'
import { formatLei } from '@/lib/format-ro'
import { queryKeys } from '@/lib/query-keys'
import { stergeRegula } from '@/lib/supabase/queries/cheltuieli-recurente'
import { toast } from '@/lib/ui/toast'
import { cn } from '@/lib/utils'
import { textEroare } from '@/lib/ui/text-eroare'

import { CategorieIcon } from './CategorieIcon'

export interface RecurenteListaProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  reguli: readonly RegulaRecurenta[]
  randuri: readonly RandRecurent[]
  /** Foaia se închide înainte să se deschidă formularul (nimic peste un `StepForm`). */
  onNoua: () => void
  onModifica: (regula: RegulaRecurenta) => void
}

/**
 * Lista „Cheltuieli recurente” (promptul 38-financiar, §3), într-o foaie: regulile, cu „Modifică” și „Șterge”
 * („Șterg și cele N luni generate?”; lunile modificate de mână rămân).
 */
export function RecurenteLista({ open, onOpenChange, reguli, randuri, onNoua, onModifica }: RecurenteListaProps) {
  const queryClient = useQueryClient()
  const [aleasaId, setAleasaId] = useState<string | null>(null)
  const [confirmare, setConfirmare] = useState(false)
  const [stergere, setStergere] = useState<'cu-lunile' | 'doar-regula' | null>(null)
  const [eroare, setEroare] = useState<string | null>(null)
  const aleasa = reguli.find((regula) => regula.id === aleasaId) ?? null

  const inchide = (next: boolean) => {
    if (!next) {
      setAleasaId(null)
      setConfirmare(false)
      setEroare(null)
    }
    onOpenChange(next)
  }

  const sterge = async (cuLunile: boolean) => {
    if (!aleasa || stergere) return
    setStergere(cuLunile ? 'cu-lunile' : 'doar-regula')
    setEroare(null)
    try {
      await stergeRegula(aleasa, randuri, cuLunile)
      void queryClient.invalidateQueries({ queryKey: queryKeys.cheltuieli })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      toast.success('Cheltuiala recurentă s-a șters')
      setAleasaId(null)
      setConfirmare(false)
    } catch (cause) {
      setEroare(textEroare(cause, 'Nu s-a șters.'))
    } finally {
      setStergere(null)
    }
  }

  let titlu = 'Cheltuieli recurente'
  let continut: React.ReactNode
  if (aleasa && confirmare) {
    const { sterge: deSters, raman } = stergereRegula(aleasa, randuri)
    titlu = 'Ștergi cheltuiala recurentă?'
    continut = (
      <div className="space-y-4">
        <p className={cn('text-fg', kitText.base)}>
          {deSters.length > 0
            ? `Șterg și ${deSters.length === 1 ? 'luna generată' : `cele ${deSters.length} luni generate`} pentru „${aleasa.descriere}”?`
            : `„${aleasa.descriere}” nu mai are luni generate neatinse.`}
          {raman > 0 ? ` ${raman === 1 ? 'O lună modificată de mână rămâne' : `${raman} luni modificate de mână rămân`}, ca cheltuieli obișnuite.` : ''}
        </p>
        {eroare ? (
          <Notice tone="danger" title="Nu s-a șters">
            {eroare}
          </Notice>
        ) : null}
        {deSters.length > 0 ? (
          <Button type="button" variant="danger" size="touch-lg" className="w-full" loading={stergere === 'cu-lunile'} disabled={Boolean(stergere)} onClick={() => void sterge(true)}>
            Șterge regula și lunile
          </Button>
        ) : null}
        <Button
          type="button"
          variant={deSters.length > 0 ? 'neutral' : 'danger'}
          size="touch-lg"
          className="w-full"
          loading={stergere === 'doar-regula'}
          disabled={Boolean(stergere)}
          onClick={() => void sterge(false)}
        >
          {deSters.length > 0 ? 'Doar regula, lunile rămân' : 'Șterge regula'}
        </Button>
        <Button type="button" variant="quiet" size="touch" className="w-full" onClick={() => setConfirmare(false)}>
          Înapoi
        </Button>
      </div>
    )
  } else if (aleasa) {
    const valori = valoriRegula(aleasa)
    titlu = aleasa.descriere
    continut = (
      <div className="space-y-4">
        <SummaryList>
          <SummaryRow label="Categorie" value={resolveCheltuialaCategorie(aleasa.categorie)} />
          {aleasa.furnizor?.trim() ? <SummaryRow label="Furnizor" value={aleasa.furnizor.trim()} /> : null}
          <SummaryRow label={`Anul ${aleasa.an}`} value={formatLei(totalRegula(valori))} />
        </SummaryList>
        <ul className={cn('grid grid-cols-2 gap-x-4 gap-y-1 px-1 text-fg', kitText.secondary)} aria-label="Sumele pe luni">
          {LUNI_LUNG.map((nume, index) => (
            <li key={nume} className={cn('flex min-w-0 flex-wrap gap-x-2', valori[index] > 0 ? null : 'text-fg-muted')}>
              <span>{nume}</span>
              <span className="ml-auto whitespace-nowrap font-semibold">{valori[index] > 0 ? formatLei(valori[index]) : '—'}</span>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          variant="primary"
          size="touch-lg"
          className="w-full"
          onClick={() => {
            inchide(false)
            onModifica(aleasa)
          }}
        >
          <Pencil aria-hidden />
          Modifică
        </Button>
        <Button type="button" variant="quiet" size="touch" className="w-full text-danger-text" onClick={() => setConfirmare(true)}>
          <Trash2 aria-hidden />
          Șterge
        </Button>
        <Button type="button" variant="quiet" size="touch" className="w-full" onClick={() => setAleasaId(null)}>
          Înapoi la listă
        </Button>
      </div>
    )
  } else {
    continut = (
      <div className="space-y-4">
        {reguli.length === 0 ? (
          <EmptyState
            icon={<Repeat />}
            title="Nicio cheltuială recurentă"
            description="Pentru ce plătești lună de lună: combustibil, curent, chirie. Se scrie câte o cheltuială pe lună."
          />
        ) : (
          <ul className="space-y-2">
            {reguli.map((regula) => (
              <li key={regula.id}>
                <ListRow
                  avatar={false}
                  leading={
                    <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-muted text-fg [&_svg]:size-5', adaptiv.randCerc)} aria-hidden>
                      <CategorieIcon kind="cheltuiala" categorie={regula.categorie} />
                    </span>
                  }
                  title={regula.descriere}
                  detail={`${resolveCheltuialaCategorie(regula.categorie)} · ${regula.an} · ${descriereScurta(regula)}`}
                  trailing={<span className={cn('font-extrabold text-fg', kitText.base)}>{formatLei(totalRegula(valoriRegula(regula)))}</span>}
                  chevron={false}
                  onClick={() => {
                    setAleasaId(regula.id)
                    setConfirmare(false)
                    setEroare(null)
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={inchide}
      title={titlu}
      description={aleasa ? undefined : 'Câte o cheltuială pe lună, pe 1 ale lunii. Fiecare lună se poate schimba separat.'}
      footer={
        aleasa ? undefined : (
          <Button
            type="button"
            variant="primary"
            size="touch-lg"
            className="w-full"
            onClick={() => {
              inchide(false)
              onNoua()
            }}
          >
            <Plus aria-hidden />
            Cheltuială recurentă nouă
          </Button>
        )
      }
    >
      {continut}
    </BottomSheet>
  )
}
