'use client'

import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Popover } from 'radix-ui'

import { Button } from '@/components/ui/button'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

import { dText } from './text'

export interface BaraUnelteProps {
  /** Filele / filtrele principale (cu număr). */
  file?: ReactNode
  /** Căutarea din listă. */
  cautare?: ReactNode
  /** Sortarea. Se pliază a doua. */
  sortare?: ReactNode
  /** Filtrele secundare (chip-uri). Se pliază primele. */
  filtre?: ReactNode
  /** Mesajul de stare (ex. „Din sezonul trecut…”). Se pliază al treilea. */
  mesaj?: ReactNode
  /** Comutatorul Listă / Tabel / Calendar, la capătul din dreapta. */
  vedere?: ReactNode
  /** Înaintea comutatorului: export CSV, acțiunile în bloc. */
  dreapta?: ReactNode
  className?: string
}

type Pliabil = 'filtre' | 'sortare' | 'mesaj'
const ORDINE_PLIERE: readonly Pliabil[] = ['filtre', 'sortare', 'mesaj']

/** Ce se pliază când nu încap `n` elemente: în ordinea filtre → sortare → mesaj, doar cele prezente. Pur, testat. */
export function elementePliate(prezente: readonly Pliabil[], n: number): Pliabil[] {
  return ORDINE_PLIERE.filter((cheie) => prezente.includes(cheie)).slice(0, Math.max(0, n))
}

/**
 * Bara de unelte de desktop (promptul 37, §2): **un singur rând de 46 px** — filele, căutarea, sortarea, filtrele,
 * mesajul de stare, comutatorul vederii. Ce nu încape (măsurat, nu după puncte de rupere) trece, în ordinea
 * filtre → sortare → mesaj, într-un meniu „Filtre”; bara nu trece niciodată pe al doilea rând.
 */
export function BaraUnelte({ file, cautare, sortare, filtre, mesaj, vedere, dreapta, className }: BaraUnelteProps) {
  const esteDesktop = useEsteDesktop()
  const ref = useRef<HTMLDivElement>(null)
  const [pliate, setPliate] = useState(0)
  const [, setMasurare] = useState(0)
  const latimeRef = useRef(0)

  const prezente = ORDINE_PLIERE.filter((cheie) => ({ filtre, sortare, mesaj })[cheie] != null)
  const ascunse = elementePliate(prezente, pliate)
  const ascuns = (cheie: Pliabil) => ascunse.includes(cheie)

  // După fiecare desenare: dacă rândul nu încape, mai pliem un element (la cadrul următor; bara are
  // `overflow-hidden`, deci nu trece niciodată pe al doilea rând nici în acel cadru).
  const nrPrezente = prezente.length
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || pliate >= nrPrezente) return
    const cadru = window.requestAnimationFrame(() => {
      if (el.scrollWidth > el.clientWidth + 1) setPliate((curent) => Math.min(curent + 1, nrPrezente))
    })
    return () => window.cancelAnimationFrame(cadru)
  })

  // Fereastra s-a lărgit: încercăm din nou cu toate elementele în rând.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    latimeRef.current = el.clientWidth
    const observer = new ResizeObserver(() => {
      const latime = el.clientWidth
      if (latime > latimeRef.current + 1) setPliate(0)
      // Mai îngustă: o nouă desenare reface măsurarea (efectul de mai sus pliază ce nu mai încape).
      else if (latime < latimeRef.current - 1) setMasurare((n) => n + 1)
      latimeRef.current = latime
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  if (!esteDesktop) return null

  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="Unelte"
      data-bara-unelte=""
      className={cn('flex h-d-unelte shrink-0 flex-nowrap items-center gap-2.5 overflow-hidden border-b border-border px-5', className)}
    >
      {file}
      {cautare}
      {sortare && !ascuns('sortare') ? sortare : null}
      {filtre && !ascuns('filtre') ? <div className="flex shrink-0 items-center gap-1.5">{filtre}</div> : null}
      {ascunse.length > 0 ? (
        <Popover.Root>
          <Popover.Trigger asChild>
            <Button type="button" variant="neutral" size="d">
              <SlidersHorizontal aria-hidden />
              Filtre
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={4}
              className="z-popover grid max-w-sm gap-2.5 rounded-d-caseta border border-border-strong bg-surface-raised p-3 text-fg shadow-2"
            >
              {ascuns('sortare') ? sortare : null}
              {ascuns('filtre') ? <div className="flex flex-wrap items-center gap-1.5">{filtre}</div> : null}
              {ascuns('mesaj') ? mesaj : null}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      ) : null}
      <div className="min-w-2 flex-1" />
      {mesaj && !ascuns('mesaj') ? <div className="shrink-0">{mesaj}</div> : null}
      {dreapta ? <div className="flex shrink-0 items-center gap-2">{dreapta}</div> : null}
      {vedere}
    </div>
  )
}

/** Mesajul de stare din bara de unelte (ex. „Din sezonul trecut: 2 comenzi · 1.250 lei de încasat”). */
export function MesajUnelte({ children, onClick, ton = 'avertizare' }: { children: ReactNode; onClick?: () => void; ton?: 'avertizare' | 'info' }) {
  const clase = cn(
    'inline-flex h-d-fila items-center whitespace-nowrap rounded-[6px] border px-2.5',
    dText.secundar,
    ton === 'avertizare' ? 'border-warning-border bg-warning-bg text-warning-text' : 'border-info-border bg-info-bg text-info-text',
  )
  if (!onClick) return <span className={clase}>{children}</span>
  return (
    <button type="button" onClick={onClick} className={cn(clase, 'cursor-pointer font-semibold hover:opacity-90')}>
      {children}
    </button>
  )
}

/**
 * Corpul paginii de desktop sub antet (promptul 37, §2): bara de unelte (opțională), apoi restul ferestrei. Cu
 * `derulare` (tablouri: Acasă, Bani, Stocuri), corpul derulează ca un singur panou; altfel lista, fișa și tabelul
 * își au derularea lor, iar pagina nu derulează.
 */
export function CorpDesktop({ unelte, derulare = false, children, className }: { unelte?: ReactNode; derulare?: boolean; children: ReactNode; className?: string }) {
  return (
    <ContextCorp.Provider value={derulare ? 'panou' : 'plin'}>
      <div className="flex min-h-0 flex-1 flex-col" data-corp-desktop="">
        {unelte}
        <div className={cn('min-h-0 flex-1', derulare ? 'overflow-y-auto overscroll-contain' : 'overflow-hidden', className)}>{children}</div>
      </div>
    </ContextCorp.Provider>
  )
}

const ContextCorp = createContext<'plin' | 'panou' | null>(null)

/**
 * `plin` = lista / fișa / tabelul sunt în corpul de desktop fără derulare de pagină: umplu înălțimea și derulează
 * fiecare. `null` = în afara lui (o pagină încă neconvertită): se poartă ca în 35 / 36.
 */
export function useCorpDesktop() {
  return useContext(ContextCorp)
}

/** Titlul mic de deasupra listei („5 comenzi · sezonul 2026–2027”). */
export function TitluLista({ children }: { children: ReactNode }) {
  return <p className={cn('px-3.5 pb-1 pt-2 text-fg-subtle', dText.eticheta)}>{children}</p>
}
