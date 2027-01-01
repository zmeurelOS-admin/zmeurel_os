'use client'

import type { ReactNode } from 'react'
import Link from '@/components/app/LinkLaCerere'
import { Ellipsis } from 'lucide-react'

import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { MeniuActiuni, type ElementMeniu } from './Meniu'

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
    const clase = cn(buttonVariants({ variant, size: 'd' }), actiune.disabled && 'pointer-events-none opacity-50')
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
    <Button type="button" variant={variant} size="d" loading={actiune.loading} disabled={actiune.disabled} onClick={actiune.onClick}>
      {actiune.loading ? null : actiune.icon}
      {actiune.eticheta}
    </Button>
  )
}

/**
 * Acțiunile din capul unei fișe pe desktop (promptul 36, §A1; compacte din 37): un rând de butoane de 32 px —
 * acțiunea principală (colorată) și câteva acțiuni dese — iar restul în meniul „⋯” (`MeniuActiuni`). Acțiunile
 * periculoase stau la sfârșitul meniului, cu text roșu. Doar pe desktop; pe telefon foaia își păstrează butoanele.
 */
export function ActiuniFisa({ principala, rand = [], meniu = [], etichetaMeniu = 'Mai multe acțiuni', className }: ActiuniFisaProps) {
  if (!principala && rand.length === 0 && meniu.length === 0) return null
  const elemente: ElementMeniu[] = meniu.map((actiune) => ({ ...actiune }))
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {principala ? <ButonActiune actiune={principala} principal /> : null}
      {rand.map((actiune) => (
        <ButonActiune key={actiune.cheie} actiune={actiune} principal={false} />
      ))}
      {meniu.length > 0 ? (
        <MeniuActiuni
          elemente={elemente}
          declansator={
            <Button type="button" variant="quiet" size="d-icon" aria-label={etichetaMeniu}>
              <Ellipsis aria-hidden />
            </Button>
          }
        />
      ) : null}
    </div>
  )
}
