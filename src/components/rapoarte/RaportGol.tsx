import Link from '@/components/app/LinkLaCerere'

import { EmptyState, buttonVariants } from '@/components/kit'

/** Ferma fără nimic notat (promptul 53): în locul cifrelor pe zero, ce se notează întâi. */
export function RaportGol() {
  return (
    <EmptyState
      title="Încă nu e nimic de arătat"
      description="Cifrele apar singure din recoltările, vânzările și cheltuielile pe care le notezi."
      action={
        <div className="flex flex-col gap-2.5">
          <Link href="/recoltari?add=1" className={buttonVariants({ variant: 'primary', size: 'touch-lg' })}>
            Notează o recoltare
          </Link>
          <Link href="/cheltuieli?add=1" className={buttonVariants({ variant: 'neutral', size: 'touch-lg' })}>
            Notează o cheltuială
          </Link>
        </div>
      }
    />
  )
}
