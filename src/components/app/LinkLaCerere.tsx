'use client'

import NextLink from 'next/link'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { useContext, type ComponentProps } from 'react'

/**
 * `<Link>` pentru ecranele aplicației (promptul 54, §3): pagina se preîncarcă doar la atingere sau la trecerea cu
 * mouse-ul, nu când linkul intră pe ecran. Fiecare preîncărcare trece prin `proxy.ts` (sesiunea, apartenența, ferma),
 * deci un ecran cu multe linkuri încărca baza cu pagini pe care nu le deschide nimeni.
 * (`prefetch={false}` din Next oprește și preîncărcarea de la atingere, de aceea se cere aici de mână.)
 */
export default function Link({ href, onMouseEnter, onTouchStart, ...props }: Omit<ComponentProps<typeof NextLink>, 'prefetch'>) {
  // Din context, nu cu `useRouter`: în afara aplicației (teste) nu există router și linkul merge ca un `<a>`.
  const router = useContext(AppRouterContext)
  const preincarca = () => {
    if (typeof href === 'string' && href.startsWith('/') && !href.startsWith('/api/')) router?.prefetch(href)
  }
  return (
    <NextLink
      {...props}
      href={href}
      prefetch={false}
      onMouseEnter={(event) => {
        onMouseEnter?.(event)
        preincarca()
      }}
      onTouchStart={(event) => {
        onTouchStart?.(event)
        preincarca()
      }}
    />
  )
}
