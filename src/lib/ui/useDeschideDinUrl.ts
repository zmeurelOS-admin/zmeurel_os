'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { useEsteDesktop } from './useEsteDesktop'

/** `?deschide=<id>` → adresa de după: pe desktop rândul ales e `?id=`, pe telefon se deschide foaia. Pur, testat. */
export function adresaDupaDeschidere(pathname: string, search: string, esteDesktop: boolean): string {
  const parametri = new URLSearchParams(search)
  const id = parametri.get('deschide')
  parametri.delete('deschide')
  if (esteDesktop && id) parametri.set('id', id)
  const text = parametri.toString()
  return text ? `${pathname}?${text}` : pathname
}

/**
 * Deschide un rând venit din altă pagină (`?deschide=<id>`, din Registrul de încasări și plăți), o singură dată.
 * `deschide` îl aduce pe ecran (luna lui, iar pe telefon foaia).
 */
export function useDeschideDinUrl(gata: boolean, deschide: (id: string, esteDesktop: boolean) => void): void {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const esteDesktop = useEsteDesktop()
  const id = new URLSearchParams(search).get('deschide')
  const facut = useRef<string | null>(null)

  useEffect(() => {
    if (!id) {
      facut.current = null
      return
    }
    if (!gata || facut.current === id) return
    facut.current = id
    deschide(id, esteDesktop)
    router.replace(adresaDupaDeschidere(pathname, search, esteDesktop), { scroll: false })
  }, [deschide, esteDesktop, gata, id, pathname, router, search])
}
