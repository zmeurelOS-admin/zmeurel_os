'use client'

import type { ReactNode } from 'react'
import { Plus, Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

import { BandaCifre, type CifraBanda } from './Elemente'
import { dFocus, dText } from './text'

/** Evenimentul care deschide căutarea globală (ascultat de `CautareGlobala`). Kitul nu citește date. */
export const EVENIMENT_CAUTARE = 'caietul:deschide-cautarea'

export function deschideCautarea() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENIMENT_CAUTARE))
}

export interface ActiuneAntet {
  label: string
  onClick: () => void
  /** Fără iconiță se pune „+”. `null` = fără iconiță. */
  icon?: ReactNode | null
  disabled?: boolean
}

/** Câmpul de căutare din antet (32 px, 220 px): deschide căutarea globală (Ctrl K / ⌘ K). */
export function CampCautare({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={deschideCautarea}
      aria-label="Caută comandă, client, parcelă (Ctrl K)"
      aria-keyshortcuts="Control+K Meta+K"
      className={cn(
        // `@container`: când antetul e plin și câmpul se strânge, `Ctrl K` dispare, nu se taie „Caută…”.
        '@container flex h-d-control w-[min(220px,16vw)] min-w-[110px] shrink items-center gap-2 rounded-d border border-border bg-surface px-2.5 text-left text-fg-subtle hover:bg-surface-muted',
        dText.baza,
        dFocus,
        className,
      )}
    >
      <Search className="size-d-icon shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 whitespace-nowrap">Caută…</span>
      <kbd className={cn('hidden shrink-0 whitespace-nowrap rounded border border-border-strong px-1 font-mono @[170px]:inline', dText.eticheta)}>Ctrl K</kbd>
    </button>
  )
}

export interface AntetPaginaProps {
  titlu: ReactNode
  /** Înaintea titlului (ex. „înapoi” la o pagină-fișă). */
  inainte?: ReactNode
  /** Comutatoarele paginii (Comenzi · Livrări azi, filele Tratamentelor). */
  comutatoare?: ReactNode
  /** Selectorul paginii (ex. „Sezonul 2026–2027”, perioada). */
  selector?: ReactNode
  /** Banda de cifre (2–4). */
  cifre?: readonly CifraBanda[]
  /** Acțiunea principală a paginii („+ Comandă nouă”). */
  actiune?: ActiuneAntet | null
  /** Butoane în plus, înaintea acțiunii principale (ex. „Din mesaj”). */
  alte?: ReactNode
  /** Fără câmpul de căutare (Admin, asociația). */
  faraCautare?: boolean
  className?: string
}

/**
 * Antetul paginii de desktop (promptul 37, §2): **52 px**, pe o linie — titlul (18 px), comutatoarele, selectorul,
 * banda de cifre; în dreapta căutarea globală și acțiunile (32 px, principala colorată). Doar de la 1024 px.
 */
export function AntetPagina({ titlu, inainte, comutatoare, selector, cifre, actiune, alte, faraCautare = false, className }: AntetPaginaProps) {
  const esteDesktop = useEsteDesktop()
  if (!esteDesktop) return null
  return (
    <header
      data-antet-pagina=""
      className={cn('flex h-d-antet shrink-0 items-center gap-3.5 border-b border-border bg-page px-5', className)}
    >
      {inainte}
      <h1 className={cn('shrink-0 whitespace-nowrap font-bold text-fg', dText.titlu)}>{titlu}</h1>
      {comutatoare ? <div className="flex shrink-0 items-center gap-2">{comutatoare}</div> : null}
      {selector ? <div className="shrink-0">{selector}</div> : null}
      {cifre && cifre.length > 0 ? <BandaCifre cifre={cifre} className="overflow-hidden" /> : null}
      <div className="min-w-0 flex-1" />
      {faraCautare ? null : <CampCautare />}
      {alte ? <div className="flex shrink-0 items-center gap-2">{alte}</div> : null}
      {actiune ? (
        <Button type="button" variant="primary" size="d" className="shrink-0" onClick={actiune.onClick} disabled={actiune.disabled}>
          {actiune.icon === undefined ? <Plus aria-hidden /> : actiune.icon}
          {actiune.label}
        </Button>
      ) : null}
    </header>
  )
}
