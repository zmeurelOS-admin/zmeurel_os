'use client'

import type { ReactNode } from 'react'
import Link from '@/components/app/LinkLaCerere'
import { Check } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'

import { cn } from '@/lib/utils'

import { dFocus, dText } from './text'

export interface ElementMeniu {
  cheie: string
  eticheta: string
  icon?: ReactNode
  /** Un clic face acțiunea (exclusiv cu `href`). */
  onClick?: () => void
  /** Legătură internă sau externă (WhatsApp). */
  href?: string
  /** Legătură externă, într-o filă nouă. */
  extern?: boolean
  disabled?: boolean
  loading?: boolean
  /** Acțiune care strică ceva (Anulează, Șterge): textul roșu, jos în meniu, după un separator. */
  pericol?: boolean
  /** Alegerea curentă (sortare, sezon): bifa în stânga, `role="menuitemradio"`. */
  bifat?: boolean
}

export interface MeniuActiuniProps {
  /** Butonul care deschide meniul (un `Button` de desktop). */
  declansator: ReactNode
  elemente: readonly ElementMeniu[]
  /** Elementele sunt alegeri (sortare, sezon): o singură bifă. */
  alegere?: boolean
  align?: 'start' | 'end'
  /** Conținut liber în locul listei (ex. filtrele pliate din bara de unelte). */
  children?: ReactNode
  className?: string
}

const claseElement = cn(
  'flex h-d-control w-full cursor-pointer select-none items-center gap-2 rounded-[6px] px-2.5 text-left font-medium text-fg outline-none',
  'data-[highlighted]:bg-surface-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  dText.baza,
)

/** Ordinea din meniu: întâi cele sigure, apoi cele periculoase (cu separator). Pur, testat. */
export function ordoneazaMeniu<T extends { pericol?: boolean }>(elemente: readonly T[]): T[] {
  return [...elemente.filter((element) => !element.pericol), ...elemente.filter((element) => element.pericol)]
}

/**
 * Meniul derulant de desktop (promptul 37, §1): rânduri de 32 px, text de 13.5 px, separator înaintea acțiunilor
 * periculoase. Peste `DropdownMenu` din `radix-ui` (săgeți, Esc, `role="menu"`). Îl folosesc „⋯” din capul fișei,
 * sortarea, selectorul de sezon și „Filtre” din bara de unelte.
 */
export function MeniuActiuni({ declansator, elemente, alegere = false, align = 'end', children, className }: MeniuActiuniProps) {
  const ordonate = alegere ? [...elemente] : ordoneazaMeniu(elemente)
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>{declansator}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={4}
          className={cn('z-popover min-w-56 max-w-sm rounded-d-caseta border border-border-strong bg-surface-raised p-1 text-fg shadow-2', className)}
        >
          {children}
          {ordonate.map((element, index) => {
            const separator = element.pericol && index > 0 && !ordonate[index - 1]?.pericol
            const clase = cn(claseElement, element.pericol && 'text-danger-text')
            const continut = (
              <>
                {alegere ? <Check className={cn(element.bifat ? 'opacity-100' : 'opacity-0')} aria-hidden /> : element.icon}
                <span className="min-w-0 flex-1 truncate">{element.eticheta}</span>
              </>
            )
            return (
              <div key={element.cheie}>
                {separator ? <DropdownMenu.Separator className="my-1 h-px bg-border-subtle" /> : null}
                {element.href ? (
                  <DropdownMenu.Item asChild disabled={element.disabled} className={cn(clase, dFocus)}>
                    {element.extern ? (
                      <a href={element.href} target="_blank" rel="noopener noreferrer">
                        {continut}
                      </a>
                    ) : (
                      <Link href={element.href}>{continut}</Link>
                    )}
                  </DropdownMenu.Item>
                ) : alegere ? (
                  <DropdownMenu.CheckboxItem
                    checked={Boolean(element.bifat)}
                    disabled={element.disabled}
                    className={clase}
                    onSelect={() => element.onClick?.()}
                  >
                    {continut}
                  </DropdownMenu.CheckboxItem>
                ) : (
                  <DropdownMenu.Item disabled={element.disabled || element.loading} className={clase} onSelect={() => element.onClick?.()}>
                    {continut}
                  </DropdownMenu.Item>
                )}
              </div>
            )
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
