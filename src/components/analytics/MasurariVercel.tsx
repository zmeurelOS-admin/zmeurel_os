'use client'

import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'

import { adresaFaraSecrete } from '@/lib/analytics/adresa-fara-secrete'
import { esteRefuzata } from '@/lib/masurare/trimite'

const curata = <T extends { url: string }>(eveniment: T): T | null =>
  esteRefuzata() ? null : { ...eveniment, url: adresaFaraSecrete(eveniment.url) }

/**
 * Vercel Web Analytics și Speed Insights (fără cookie-uri), cu adresele curățate de tokenuri (promptul 50). După „Nu mă
 * număra” nu trimit nimic.
 */
export function MasurariVercel() {
  return (
    <>
      <Analytics beforeSend={curata} />
      <SpeedInsights beforeSend={curata} />
    </>
  )
}
