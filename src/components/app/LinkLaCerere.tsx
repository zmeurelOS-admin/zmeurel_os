'use client'

import NextLink from 'next/link'
import { useState, type ComponentProps } from 'react'

/**
 * `<Link>` pentru ecranele aplicației (promptul 54, §3): pagina se preîncarcă doar la atingere sau la trecerea cu
 * mouse-ul, nu când linkul intră pe ecran. Fiecare preîncărcare trece prin `proxy.ts` (sesiunea, apartenența, ferma),
 * deci un ecran cu multe linkuri încărca baza cu pagini pe care nu le deschide nimeni.
 * (`prefetch={false}` din Next oprește și preîncărcarea de la atingere, de aceea se pornește aici, prin `prefetch`.)
 * Nu importa nimic din `next/dist`: pe Vercel modulul lipsea și `/start` răspundea 500.
 */
export default function Link({ href, onMouseEnter, onTouchStart, ...props }: Omit<ComponentProps<typeof NextLink>, 'prefetch'>) {
  const [cerut, setCerut] = useState(false)
  const sePreincarca = typeof href === 'string' && href.startsWith('/') && !href.startsWith('/api/')
  return (
    <NextLink
      {...props}
      href={href}
      prefetch={cerut && sePreincarca ? null : false}
      onMouseEnter={(event) => {
        onMouseEnter?.(event)
        setCerut(true)
      }}
      onTouchStart={(event) => {
        onTouchStart?.(event)
        setCerut(true)
      }}
    />
  )
}
