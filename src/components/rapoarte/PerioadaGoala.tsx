import Link from '@/components/app/LinkLaCerere'

import { EmptyState, buttonVariants } from '@/components/kit'

/** Perioada fără nimic notat (promptul 55): un an gol nu e un rezultat de 0 lei. Butonul duce la ultimul an cu date. */
export function PerioadaGoala({ cand, ultimulAn }: { cand: string; ultimulAn: number }) {
  return (
    <EmptyState
      title={`${cand.charAt(0).toUpperCase()}${cand.slice(1)} nu e nimic notat încă`}
      description="Ce ai notat înainte e la locul lui."
      action={
        <Link href={`/rapoarte/anual?an=${ultimulAn}`} className={buttonVariants({ variant: 'primary', size: 'touch-lg' })}>
          Vezi {ultimulAn}
        </Link>
      }
    />
  )
}
