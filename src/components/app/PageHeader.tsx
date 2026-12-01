'use client'

import { type DashboardContentShellVariant } from '@/components/app/DashboardContentShell'
import { CompactPageHeader } from '@/components/layout/CompactPageHeader'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import { AntetPagina, type ActiuneAntet, type CifraBanda } from '@/components/kit'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { useAddAction } from '@/contexts/AddActionContext'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  title: string
  /** Titlul afișat sub 768 px în locul lui `title`. */
  phoneTitle?: string
  subtitle?: string
  rightSlot?: React.ReactNode
  summary?: React.ReactNode
  headerClassName?: string
  /** Asociație: acțiunile din dreapta vizibile și pe telefon (altfel doar de la 768 px). */
  expandRightSlotOnMobile?: boolean
  /** Asociație: pe telefon, acțiunile sub titlu, pe rând separat. */
  stackMobileRightSlotBelowTitle?: boolean
  /** Fără efect din promptul 34 (§10): antetul are lățimea coloanei modulelor. Rămâne pentru paginile vechi. */
  contentVariant?: DashboardContentShellVariant
  /** Desktop (de la 1024 px, promptul 35): acțiunea principală a paginii, în dreapta antetului. */
  actiune?: ActiuneAntet | null
  /** Desktop: comutatoarele paginii („Listă / Tabel”, „Comenzi / Livrări azi”). */
  comutatoare?: React.ReactNode
  /** Desktop: butoane în plus, înaintea acțiunii principale. */
  alteActiuni?: React.ReactNode
  /** Desktop: fără câmpul de căutare globală. */
  faraCautare?: boolean
  /** Desktop (promptul 37): banda de cifre din antet. */
  cifre?: readonly CifraBanda[]
  /** Desktop (promptul 37): selectorul paginii (ex. sezonul). */
  selector?: React.ReactNode
  /** Desktop (promptul 37): înaintea titlului (ex. „înapoi”). */
  inainte?: React.ReactNode
  /** Desktop: `rightSlot` nu apare în antetul compact (ex. o iconiță decorativă). */
  faraRightSlotPeDesktop?: boolean
}

/**
 * Antetul unui ecran (promptul 34, §10): același pe telefon și pe desktop. Clopoțelul stă aici doar pe telefon; pe
 * desktop, clopoțelul și contul sunt în bara laterală. Butonul de adăugare al paginii (`useAddAction`, Material
 * săditor) apare în dreapta de la 768 px. De la 1024 px (promptul 35, §1), în dreapta mai stau căutarea globală,
 * comutatoarele paginii și acțiunea principală (`AntetDesktop`), în locul barei fixe de jos.
 */
export function PageHeader({
  title,
  phoneTitle,
  subtitle,
  rightSlot,
  summary,
  headerClassName,
  expandRightSlotOnMobile,
  stackMobileRightSlotBelowTitle,
  actiune,
  comutatoare,
  alteActiuni,
  faraCautare,
  cifre,
  selector,
  inainte,
  faraRightSlotPeDesktop,
}: PageHeaderProps) {
  const { triggerAddAction, currentLabel, hasAction } = useAddAction()
  const esteDesktop = useEsteDesktop()

  // De la 1024 px (promptul 37, §2): antetul compact de 52 px, pe o linie. Pe telefon, antetul de mai jos, neschimbat.
  if (esteDesktop) {
    // Cu acțiunea principală dată, butonul de adăugare al paginii (`useAddAction`) nu se mai dublează.
    const butonAdaugare = hasAction && !actiune
    const dreapta = (rightSlot && !faraRightSlotPeDesktop) || butonAdaugare
    return (
      <AntetPagina
        titlu={title}
        inainte={inainte}
        comutatoare={comutatoare}
        selector={selector}
        cifre={cifre}
        actiune={actiune}
        faraCautare={faraCautare}
        className={headerClassName}
        alte={
          dreapta || alteActiuni ? (
            <>
              {rightSlot && !faraRightSlotPeDesktop ? rightSlot : null}
              {butonAdaugare ? (
                <button
                  type="button"
                  onClick={triggerAddAction}
                  className="inline-flex h-d-control items-center rounded-d border border-border bg-surface px-3 text-d-baza font-semibold text-fg hover:bg-surface-muted"
                >
                  {currentLabel}
                </button>
              ) : null}
              {alteActiuni}
            </>
          ) : null
        }
      />
    )
  }

  return (
    <CompactPageHeader
      title={title}
      phoneTitle={phoneTitle}
      subtitle={subtitle}
      summary={summary}
      className={headerClassName}
      stackMobileRightSlotBelow={stackMobileRightSlotBelowTitle}
      rightSlot={
        <>
          <div className="md:hidden">
            <NotificationBell />
          </div>
          {hasAction ? (
            <button
              type="button"
              onClick={triggerAddAction}
              className="hidden min-h-touch items-center rounded-control border border-border bg-surface px-4 font-semibold text-fg hover:bg-surface-muted md:inline-flex"
            >
              {currentLabel}
            </button>
          ) : null}
          {rightSlot ? (
            <div className={cn('flex min-w-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2', !expandRightSlotOnMobile && 'hidden md:flex')}>
              {rightSlot}
            </div>
          ) : null}
        </>
      }
    />
  )
}
