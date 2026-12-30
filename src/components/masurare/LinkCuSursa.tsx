'use client'

import Link from 'next/link'
import { useSyncExternalStore, type ComponentProps } from 'react'

import { cuSursa } from '@/lib/masurare/intrare'

const faraAbonare = () => () => {}

/** Link intern care duce mai departe `utm_*` din adresă (promptul 50). Pe server și fără campanie: linkul obișnuit. */
export function LinkCuSursa({ href, ...props }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const completa = useSyncExternalStore(
    faraAbonare,
    () => cuSursa(href),
    () => href,
  )
  return <Link href={completa} {...props} />
}
