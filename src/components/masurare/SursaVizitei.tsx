'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { esteEmailDemo } from '@/lib/auth/domenii-ascunse'
import { esteHostExtrasezon } from '@/app/comanda/magazin'
import { estePaginaExclusa, estePaginaPublica } from '@/lib/masurare/evenimente'
import { cuSursa, tineIntrarea } from '@/lib/masurare/intrare'
import { noteazaEveniment, opresteMasurarea } from '@/lib/masurare/trimite'

/** Există o sesiune în acest browser? Fără cookie, prima pagină nu încarcă deloc clientul Supabase. */
function areCookieDeSesiune(): boolean {
  return /(^|;\s*)sb-[^=]*-auth-token/.test(document.cookie)
}

/**
 * În toată aplicația (promptul 50): ține minte cum a intrat omul (în memorie), numără vizita paginilor publice (doar cu
 * acord) și, la un cont tocmai făcut, îi scrie o dată sursa.
 */
export function SursaVizitei() {
  const pathname = usePathname()

  useEffect(() => {
    if (estePaginaExclusa(pathname) || esteHostExtrasezon(window.location.hostname)) return
    tineIntrarea()
    let activ = true
    void (async () => {
      let user: { id: string; email?: string | null; created_at?: string } | null = null
      if (areCookieDeSesiune()) {
        const { getSupabase } = await import('@/lib/supabase/client')
        const { data } = await getSupabase().auth.getSession()
        user = data.session?.user ?? null
      }
      if (!activ) return
      if (user && !esteEmailDemo(user.email)) {
        opresteMasurarea()
        const { noteazaSursaCont } = await import('@/lib/masurare/sursa-cont')
        await noteazaSursaCont(user)
        return
      }
      if (user) {
        // În demo, adresa ține campania și după o reîncărcare a paginii (fără să scriem nimic în browser).
        const acum = `${window.location.pathname}${window.location.search}`
        const cu = cuSursa(acum)
        if (cu !== acum) window.history.replaceState(window.history.state, '', cu)
      }
      if (estePaginaPublica(pathname)) noteazaEveniment('vizita')
    })().catch(() => {})
    return () => {
      activ = false
    }
  }, [pathname])

  return null
}
