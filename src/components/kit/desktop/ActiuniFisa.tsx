'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { Ellipsis } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'

import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { kitFocus, kitText } from '../text'

export interface ActiuneFisa {
  cheie: string
  eticheta: string
  icon?: ReactNode
  /** Un clic face acțiunea (exclusiv cu `href`). */
  onClick?: () => void
  /** Legătură internă sau externă (WhatsApp). */
  href?: string
  /** Legătură externă, într-o filă nouă. */
  extern?: boolean
  loading?: boolean
  disabled?: boolean
  /** Acțiune care strică ceva (Anulează, Șterge): textul roșu, jos în meniu. */
  pericol?: boolean
}

export interface ActiuniFisaProps {
  /** Acțiunea principală a stării (ex. „Pune în livrare”). */
  principala?: ActiuneFisa | null
  /** Acțiunile din rând, lângă cea principală. */
  rand?: readonly ActiuneFisa[]
  /** Restul, în meniul „⋯”. */
  meniu?: readonly ActiuneFisa[]
  /** Eticheta butonului „⋯” (cititorul de ecran). */
  etichetaMeniu?: string
  className?: string
}

function ButonActiune({ actiune, principal }: { actiune: ActiuneFisa; principal: boolean }) {
  const variant = principal ? 'primary' : 'neutral'
  if (actiune.href) {
    const clase = cn(buttonVariants({ variant, size: 'touch' }), actiune.disabled && 'pointer-events-none opacity-50')
    return actiune.extern ? (
      <a href={actiune.href} target="_blank" rel="noopener noreferrer" className={clase} aria-disabled={actiune.disabled || undefined}>
        {actiune.icon}
        {actiune.eticheta}
      </a>
    ) : (
      <Link href={actiune.href} className={clase} aria-disabled={actiune.disabled || undefined}>
        {actiune.icon}
        {actiune.eticheta}
      </Link>
    )
  }
  return (
    <Button type="button" variant={variant} size="touch" loading={actiune.loading} disabled={actiune.disabled} onClick={actiune.onClick}>
      {actiune.icon}
      {actiune.eticheta}
    </Button>
  )
}

const claseElementMeniu = cn(
  'flex min-h-touch w-full cursor-pointer select-none items-center gap-3 rounded-control px-3 py-2 text-left font-semibold text-fg outline-none',
  'data-[highlighted]:bg-surface-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0',
  kitText.base,
)

/**
 * Acțiunile din capul unei fișe pe desktop (promptul 36, §A1): un rând compact — acțiunea principală și câteva
 * acțiuni dese — iar restul într-un meniu „⋯” (`DropdownMenu`: săgeți, Esc, `role="menu"`). Acțiunile periculoase
 * stau la sfârșitul meniului, cu text roșu. Doar pe desktop; pe telefon foaia își păstrează butoanele ei.
 */
export function ActiuniFisa({ principala, rand = [], meniu = [], etichetaMeniu = 'Mai multe acțiuni', className }: ActiuniFisaProps) {
  const sigure = meniu.filter((actiune) => !actiune.pericol)
  const periculoase = meniu.filter((actiune) => actiune.pericol)
  const ordonate = [...sigure, ...periculoase]
  if (!principala && rand.length === 0 && ordonate.length === 0) return null

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {principala ? <ButonActiune actiune={principala} principal /> : null}
      {rand.map((actiune) => (
        <ButonActiune key={actiune.cheie} actiune={actiune} principal={false} />
      ))}
      {ordonate.length > 0 ? (
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <Button type="button" variant="quiet" size="icon-touch" aria-label={etichetaMeniu}>
              <Ellipsis aria-hidden />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-popover min-w-64 max-w-sm rounded-box border border-border bg-surface p-1.5 shadow-2"
            >
              {ordonate.map((actiune, index) => {
                const separator = actiune.pericol && index > 0 && !ordonate[index - 1]?.pericol
                const clase = cn(claseElementMeniu, actiune.pericol && 'text-danger-text')
                return (
                  <div key={actiune.cheie}>
                    {separator ? <DropdownMenu.Separator className="my-1 h-px bg-border-subtle" /> : null}
                    {actiune.href ? (
                      <DropdownMenu.Item asChild disabled={actiune.disabled} className={cn(clase, kitFocus)}>
                        {actiune.extern ? (
                          <a href={actiune.href} target="_blank" rel="noopener noreferrer">
                            {actiune.icon}
                            {actiune.eticheta}
                          </a>
                        ) : (
                          <Link href={actiune.href}>
                            {actiune.icon}
                            {actiune.eticheta}
                          </Link>
                        )}
                      </DropdownMenu.Item>
                    ) : (
                      <DropdownMenu.Item
                        disabled={actiune.disabled || actiune.loading}
                        className={clase}
                        onSelect={() => actiune.onClick?.()}
                      >
                        {actiune.icon}
                        {actiune.eticheta}
                      </DropdownMenu.Item>
                    )}
                  </div>
                )
              })}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ) : null}
    </div>
  )
}
