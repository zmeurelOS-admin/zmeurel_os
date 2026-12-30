import type { ReactNode } from 'react'

import { Notice, kitText } from '@/components/kit'
import { LandingFooter } from '@/components/landing/landing-footer'
import { LandingHeader } from '@/components/landing/landing-header'
import { CONTACT_EMAIL, VERSIUNE_TERMENI, type Operator } from '@/lib/brand'
import { cn } from '@/lib/utils'

/** Cadrul comun pentru Termeni și Confidențialitate (promptul 50): titlu, data textului, operatorul, secțiuni. */
export function PaginaLegala({ titlu, operator, children }: { titlu: string; operator: Operator | null; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-page text-fg">
      <LandingHeader />
      <main className="px-4 py-8 md:py-12">
        <article className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <header className="space-y-2">
            <h1 className={cn(kitText.screen, 'font-extrabold text-fg')}>{titlu}</h1>
            <p className={cn(kitText.helper, 'text-fg-muted')}>Text din {new Date(`${VERSIUNE_TERMENI}T12:00:00`).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
          </header>
          {operator ? (
            <p className={cn(kitText.secondary, 'rounded-box border border-border bg-surface p-4 text-fg')}>
              <span className="font-bold">Operator:</span> {operator.denumire}, CUI {operator.cui}, {operator.sediu}. Contact:{' '}
              {CONTACT_EMAIL}.
            </p>
          ) : (
            <Notice tone="warning" title="Datele operatorului se completează înainte de ieșirea din beta">
              Până atunci ne scrii la {CONTACT_EMAIL}.
            </Notice>
          )}
          {children}
        </article>
      </main>
      <LandingFooter />
    </div>
  )
}

export function Sectiune({ titlu, id, children }: { titlu: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn(kitText.base, 'flex scroll-mt-4 flex-col gap-2.5 text-fg [&_a]:font-semibold [&_a]:text-primary [&_a]:underline')}>
      <h2 className={cn(kitText.section, 'font-extrabold text-fg')}>{titlu}</h2>
      {children}
    </section>
  )
}

export function Lista({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-1.5 pl-5">{children}</ul>
}

export function EmailContact() {
  return <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
}
