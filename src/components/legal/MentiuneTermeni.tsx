import Link from 'next/link'

import { kitText } from '@/components/kit'
import { cn } from '@/lib/utils'

const LINK = 'inline-block py-1 font-semibold text-primary underline'

/** Lângă orice buton care face un cont (promptul 50). */
export function MentiuneTermeni() {
  return (
    <p className={cn(kitText.helper, 'text-fg-muted')} data-testid="mentiune-termeni">
      Prin crearea contului ești de acord cu{' '}
      <Link href="/termeni" className={LINK}>
        Termenii
      </Link>{' '}
      și ai citit{' '}
      <Link href="/confidentialitate" className={LINK}>
        Confidențialitatea
      </Link>
      .
    </p>
  )
}
