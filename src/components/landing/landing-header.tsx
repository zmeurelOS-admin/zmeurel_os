import Link from 'next/link'

import { LogoCuNume } from '@/components/brand/LogoCuNume'
import { LinkCuSursa } from '@/components/masurare/LinkCuSursa'

import { buttonVariants, kitFocus, kitText } from '@/components/kit'
import { cn } from '@/lib/utils'

/** Antetul primei pagini: sigla, „Intră” și contul nou. Fără meniu: pagina e scurtă. */
export function LandingHeader() {
  return (
    <header className="border-b border-border-subtle bg-page px-4" aria-label="Antet">
      <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-2">
        <Link href="/" className={cn('flex min-w-0 items-center rounded-control', kitFocus)}>
          <LogoCuNume className="h-9 sm:h-10" />
        </Link>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <LinkCuSursa
            href="/login"
            className={cn(
              kitText.secondary,
              'inline-flex h-touch items-center rounded-box px-2.5 font-bold text-primary hover:bg-primary-soft sm:px-4',
              kitFocus,
            )}
          >
            Intră
          </LinkCuSursa>
          <LinkCuSursa href="/login?mode=register" className={cn(buttonVariants({ variant: 'primary', size: 'touch' }), kitText.secondary, 'px-3 sm:px-4')}>
            {/* Pe telefon îngust încape doar forma scurtă, lângă siglă și „Intră”. */}
            <span className="sm:hidden">Cont gratuit</span>
            <span className="hidden sm:inline">Fă-ți cont gratuit</span>
          </LinkCuSursa>
        </div>
      </div>
    </header>
  )
}
