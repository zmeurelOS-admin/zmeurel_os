'use client'

import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'

import { adresaFaraSecrete } from '@/lib/analytics/adresa-fara-secrete'

const curata = <T extends { url: string }>(eveniment: T): T => ({ ...eveniment, url: adresaFaraSecrete(eveniment.url) })

/** Vercel Web Analytics și Speed Insights (fără cookie-uri), cu adresele curățate de tokenuri (promptul 50). */
export function MasurariVercel() {
  return (
    <>
      <Analytics beforeSend={curata} />
      <SpeedInsights beforeSend={curata} />
    </>
  )
}
