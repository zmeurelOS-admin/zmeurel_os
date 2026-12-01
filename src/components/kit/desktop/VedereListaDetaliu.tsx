'use client'

import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'

import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

import { useCorpDesktop } from './BaraUnelte'
import { dFocus, dText } from './text'

export interface VedereListaDetaliuProps<T> {
  elemente: readonly T[]
  /** Id-ul unui element (pus în adresă ca `?id=`). */
  cheie: (element: T) => string
  /** Elementul ales din adresă. Lipsă sau inexistent (șters, filtrat) = primul din listă. */
  idAles: string | null
  /** `push` = clic (intră în istoric), altfel săgeți (`replace`). */
  onAlege: (id: string, optiuni: { push: boolean }) => void
  /** Rândul din listă (de obicei un `RandLista`). Conținutul e text, nu butoane: rândul întreg e opțiunea. */
  randeazaRand: (element: T, ales: boolean) => ReactNode
  /** Fișa elementului ales, în dreapta. */
  randeazaFisa: (element: T) => ReactNode
  /** Numele listei pentru cititoarele de ecran (ex. „Comenzi”). */
  etichetaLista: string
  /** Sus în listă: un titlu mic („5 comenzi · sezonul 2026–2027”) sau filtrele unei pagini fără bară de unelte. */
  capLista?: ReactNode
  /** Lista e goală (după filtre). */
  gol?: ReactNode
  /** Ce stă în dreapta când lista e goală. */
  fisaGoala?: ReactNode
  className?: string
}

/** Elementul afișat în dreapta: cel din adresă, dacă e în listă; altfel primul. Pur, testat. */
export function elementAles<T>(elemente: readonly T[], cheie: (element: T) => string, idAles: string | null): T | null {
  if (idAles) {
    const gasit = elemente.find((element) => cheie(element) === idAles)
    if (gasit) return gasit
  }
  return elemente[0] ?? null
}

/**
 * Listă + fișă pe desktop (promptul 35, §4; compactă din 37, §2): lista în stânga (360 px; 340 sub 1280 px), fișa
 * elementului ales în dreapta. În corpul paginii de desktop (`CorpDesktop`) amândouă umplu restul ferestrei și
 * derulează fiecare; pagina nu derulează. Săgețile sus / jos mută selecția, Enter trece în fișă. Doar de la 1024 px.
 */
export function VedereListaDetaliu<T>({
  elemente,
  cheie,
  idAles,
  onAlege,
  randeazaRand,
  randeazaFisa,
  etichetaLista,
  capLista,
  gol,
  fisaGoala,
  className,
}: VedereListaDetaliuProps<T>) {
  const baza = useId()
  const esteDesktop = useEsteDesktop()
  const corp = useCorpDesktop()
  const plin = corp === 'plin'
  const fisaRef = useRef<HTMLDivElement>(null)
  const ales = elementAles(elemente, cheie, idAles)
  const idEfectiv = ales ? cheie(ales) : null
  const idOptiune = (id: string) => `${baza}-${id}`

  const muta = (pas: number) => {
    if (elemente.length === 0) return
    const curent = idEfectiv ? elemente.findIndex((element) => cheie(element) === idEfectiv) : -1
    const urmator = Math.min(elemente.length - 1, Math.max(0, curent + pas))
    const id = cheie(elemente[urmator])
    onAlege(id, { push: false })
    document.getElementById(idOptiune(id))?.scrollIntoView?.({ block: 'nearest' })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      muta(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      muta(-1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      muta(-elemente.length)
    } else if (event.key === 'End') {
      event.preventDefault()
      muta(elemente.length)
    } else if (event.key === 'Enter' && ales) {
      event.preventDefault()
      fisaRef.current?.focus()
    }
  }

  if (!esteDesktop) return null

  return (
    <div
      data-lista-fisa=""
      className={cn(
        'hidden lg:grid lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[var(--d-lista)_minmax(0,1fr)]',
        plin ? 'h-full min-h-0' : 'items-start',
        className,
      )}
    >
      <section
        aria-label={etichetaLista}
        data-lista=""
        className={cn(
          'flex min-h-0 flex-col border-r border-border bg-surface',
          plin ? 'h-full' : 'sticky top-0 max-h-[calc(100dvh-2rem)] self-start',
        )}
      >
        {capLista ? <div className="shrink-0">{capLista}</div> : null}
        {elemente.length === 0 ? (
          <div className="p-4">{gol}</div>
        ) : (
          <div
            role="listbox"
            tabIndex={0}
            aria-label={etichetaLista}
            aria-activedescendant={idEfectiv ? idOptiune(idEfectiv) : undefined}
            onKeyDown={onKeyDown}
            className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', dFocus)}
          >
            {elemente.map((element) => {
              const id = cheie(element)
              const selectat = id === idEfectiv
              return (
                <div
                  key={id}
                  id={idOptiune(id)}
                  role="option"
                  aria-selected={selectat}
                  onClick={() => onAlege(id, { push: true })}
                  className={cn(
                    'cursor-pointer border-b border-l-[3px] border-b-border px-3.5 py-[9px] text-fg transition-colors',
                    dText.baza,
                    selectat ? 'border-l-primary bg-primary-soft' : 'border-l-transparent hover:bg-surface-muted',
                  )}
                >
                  {randeazaRand(element, selectat)}
                </div>
              )
            })}
          </div>
        )}
      </section>

      <div
        ref={fisaRef}
        tabIndex={-1}
        data-fisa=""
        className={cn('min-w-0 px-[22px] py-4 outline-none', plin && 'h-full min-h-0 overflow-y-auto overscroll-contain')}
      >
        {ales ? randeazaFisa(ales) : fisaGoala}
      </div>
    </div>
  )
}
