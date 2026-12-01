'use client'

import { forwardRef, useId, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { MeniuActiuni } from './Meniu'
import { dFocus, dText } from './text'

// ─── File / segmente ──────────────────────────────────────────────────────────

export interface OptiuneFila<T extends string = string> {
  value: T
  label: ReactNode
  count?: number
}

export interface FileDesktopProps<T extends string = string> {
  options: ReadonlyArray<OptiuneFila<T>>
  value: T
  onValueChange: (value: T) => void
  'aria-label': string
  className?: string
}

/**
 * Filele / segmentele de desktop (promptul 37, §1): 28 px, cu număr, ca `.tabs` din prototip. Aceeași semantică
 * ca `Segments` (`tablist` / `tab`, săgețile stânga / dreapta). Înlocuiește `Segments` / `FilterPills` pe desktop.
 */
export function FileDesktop<T extends string = string>({ options, value, onValueChange, className, 'aria-label': ariaLabel }: FileDesktopProps<T>) {
  const baza = useId()
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const curent = options.findIndex((option) => option.value === value)
    let urmator = -1
    if (event.key === 'ArrowRight') urmator = (curent + 1) % options.length
    else if (event.key === 'ArrowLeft') urmator = (curent - 1 + options.length) % options.length
    else if (event.key === 'Home') urmator = 0
    else if (event.key === 'End') urmator = options.length - 1
    if (urmator < 0) return
    event.preventDefault()
    onValueChange(options[urmator].value)
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[urmator]?.focus()
  }
  return (
    <div role="tablist" aria-label={ariaLabel} onKeyDown={onKeyDown} className={cn('inline-flex shrink-0 rounded-d bg-surface-muted p-0.5', className)}>
      {options.map((option) => {
        const ales = option.value === value
        return (
          <button
            key={option.value}
            id={`${baza}-${option.value}`}
            type="button"
            role="tab"
            aria-selected={ales}
            tabIndex={ales ? 0 : -1}
            onClick={() => onValueChange(option.value)}
            className={cn(
              'inline-flex h-d-fila items-center gap-1 whitespace-nowrap rounded-[5px] px-[11px]',
              dText.baza,
              dFocus,
              ales ? 'bg-surface-raised font-semibold text-fg shadow-1' : 'text-fg-muted hover:text-fg',
            )}
          >
            {option.label}
            {option.count !== undefined ? <span className="font-normal text-fg-subtle tabular-nums">{option.count}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

// ─── Chip de filtru ───────────────────────────────────────────────────────────

/** Chip de filtru de desktop (28 px, `aria-pressed`), cu număr. */
export function ChipFiltru({ activ, onClick, children, count, icon }: { activ: boolean; onClick: () => void; children: ReactNode; count?: number; icon?: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activ}
      onClick={onClick}
      className={cn(
        'inline-flex h-d-fila shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 [&_svg]:size-3.5',
        dText.secundar,
        dFocus,
        activ ? 'border-primary bg-primary-soft font-semibold text-primary' : 'border-border text-fg-muted hover:bg-surface-muted',
      )}
    >
      {icon}
      {children}
      {count !== undefined ? <span className="tabular-nums">{count}</span> : null}
    </button>
  )
}

/** Un grup de chip-uri (o singură alegere): `role="group"`. */
export function ChipuriFiltru<T extends string>({
  options,
  value,
  onValueChange,
  'aria-label': ariaLabel,
}: {
  options: ReadonlyArray<{ value: T; label: ReactNode; count?: number; icon?: ReactNode }>
  value: T
  onValueChange: (value: T) => void
  'aria-label': string
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex shrink-0 items-center gap-1.5">
      {options.map((option) => (
        <ChipFiltru key={option.value} activ={option.value === value} onClick={() => onValueChange(option.value)} count={option.count} icon={option.icon}>
          {option.label}
        </ChipFiltru>
      ))}
    </div>
  )
}

// ─── Căutarea din listă ───────────────────────────────────────────────────────

export interface CautareListaProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
  'aria-label': string
  className?: string
}

/** Căutarea din bara de unelte (30 px, 230 px lățime). Esc golește. */
export function CautareLista({ value, onChange, placeholder, className, 'aria-label': ariaLabel }: CautareListaProps) {
  return (
    <label
      className={cn(
        'flex h-[30px] w-[230px] min-w-[150px] shrink items-center gap-1.5 rounded-d border border-border bg-surface px-2 text-fg-subtle focus-within:border-primary',
        className,
      )}
    >
      <Search className="size-d-icon shrink-0" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.preventDefault()
            onChange('')
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoComplete="off"
        className={cn('h-full min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-subtle [&::-webkit-search-cancel-button]:hidden', dText.baza)}
      />
      {value ? (
        <button type="button" data-tinta-mica="în interiorul câmpului de 30 px" onClick={() => onChange('')} aria-label="Golește căutarea" className={cn('flex size-5 items-center justify-center rounded text-fg-subtle hover:text-fg', dFocus)}>
          <X className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </label>
  )
}

// ─── Alegere dintr-un meniu (sortare, sezon) ──────────────────────────────────

export interface SelectorMeniuProps<T extends string> {
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onValueChange: (value: T) => void
  /** Textul butonului (implicit eticheta alegerii curente). */
  eticheta?: ReactNode
  'aria-label': string
  icon?: ReactNode
  /** Butonul cu bordură (selectorul de sezon din antet) sau liniștit. */
  varianta?: 'neutral' | 'quiet'
  align?: 'start' | 'end'
}

/** Un buton de 32 px care deschide o listă de alegeri (bifa pe cea curentă). Sortarea și selectorul de sezon. */
export function SelectorMeniu<T extends string>({ value, options, onValueChange, eticheta, icon, varianta = 'neutral', align = 'start', 'aria-label': ariaLabel }: SelectorMeniuProps<T>) {
  const curenta = options.find((option) => option.value === value)
  return (
    <MeniuActiuni
      alegere
      align={align}
      declansator={
        <Button type="button" variant={varianta} size="d" aria-label={`${ariaLabel}: ${curenta?.label ?? ''}`}>
          {icon}
          {eticheta ?? curenta?.label}
          <ChevronDown className="size-3.5 opacity-70" aria-hidden />
        </Button>
      }
      elemente={options.map((option) => ({ cheie: option.value, eticheta: option.label, bifat: option.value === value, onClick: () => onValueChange(option.value) }))}
    />
  )
}

/** Sortarea din bara de unelte: iconița de sortare + ordinea curentă. */
export function MeniuSortare<T extends string>(props: Omit<SelectorMeniuProps<T>, 'icon' | 'aria-label'> & { 'aria-label'?: string }) {
  return <SelectorMeniu {...props} aria-label={props['aria-label'] ?? 'Ordinea'} icon={<ArrowUpDown aria-hidden />} />
}

// ─── Câmpuri ──────────────────────────────────────────────────────────────────

const claseCamp = cn(
  'h-d-control w-full min-w-0 rounded-d border border-border bg-surface px-2.5 text-fg outline-none placeholder:text-fg-subtle',
  'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 disabled:opacity-60 aria-[invalid=true]:border-danger',
  dText.baza,
)

/** Eticheta de deasupra unui câmp de desktop (12 px) + ajutorul / eroarea dedesubt. */
export function EtichetaCamp({ eticheta, htmlFor, ajutor, eroare, children, className }: { eticheta: ReactNode; htmlFor?: string; ajutor?: ReactNode; eroare?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('grid gap-1', className)}>
      <label htmlFor={htmlFor} className={cn('font-semibold text-fg-muted', dText.eticheta)}>
        {eticheta}
      </label>
      {children}
      {eroare ? <p className={cn('text-danger-text', dText.secundar)}>{eroare}</p> : ajutor ? <p className={cn('text-fg-subtle', dText.secundar)}>{ajutor}</p> : null}
    </div>
  )
}

/** Câmpul de desktop: 32 px, text 13.5 px. Cu `sufix` (lei, kg) în dreapta. */
export const CampDesktop = forwardRef<HTMLInputElement, ComponentProps<'input'> & { sufix?: ReactNode }>(function CampDesktop({ className, sufix, ...props }, ref) {
  if (!sufix) return <input ref={ref} className={cn(claseCamp, className)} {...props} />
  return (
    <div className="relative">
      <input ref={ref} className={cn(claseCamp, 'pr-10', className)} {...props} />
      <span className={cn('pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-fg-subtle', dText.secundar)}>{sufix}</span>
    </div>
  )
})

/** Lista derulantă nativă de desktop (32 px). */
export const SelectDesktop = forwardRef<HTMLSelectElement, ComponentProps<'select'>>(function SelectDesktop({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(claseCamp, 'pr-8', className)} {...props}>
      {children}
    </select>
  )
})

/** Zona de text de desktop (crește de la 64 px). */
export const ZonaTextDesktop = forwardRef<HTMLTextAreaElement, ComponentProps<'textarea'>>(function ZonaTextDesktop({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(claseCamp, 'h-auto min-h-16 py-1.5', className)} {...props} />
})

// ─── Navigarea pe perioade (luna) ─────────────────────────────────────────────

/** „‹ Noiembrie 2026 ›” pe desktop: butoane de 32 px, eticheta în mijloc (`aria-live`). */
export function NavigarePerioada({
  eticheta,
  onInapoi,
  onInainte,
  inainteDezactivat = false,
  etichetaInapoi = 'Luna dinainte',
  etichetaInainte = 'Luna următoare',
}: {
  eticheta: ReactNode
  onInapoi: () => void
  onInainte: () => void
  inainteDezactivat?: boolean
  etichetaInapoi?: string
  etichetaInainte?: string
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button type="button" variant="quiet" size="d-icon" aria-label={etichetaInapoi} onClick={onInapoi}>
        <ChevronLeft aria-hidden />
      </Button>
      <span className={cn('min-w-[118px] whitespace-nowrap text-center font-semibold text-fg', dText.baza)} aria-live="polite">
        {eticheta}
      </span>
      <Button type="button" variant="quiet" size="d-icon" aria-label={etichetaInainte} disabled={inainteDezactivat} onClick={onInainte}>
        <ChevronRight aria-hidden />
      </Button>
    </div>
  )
}
