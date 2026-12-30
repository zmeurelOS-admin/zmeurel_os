/**
 * Pixelul Meta (promptul 50, §8): pornit doar cu `NEXT_PUBLIC_META_PIXEL_ID` la build **și** cu „Accept” pe rândul lui.
 * Fără variabilă nu se încarcă nimic și nu apare nicio întrebare despre el. Trimite doar numele evenimentului, fără
 * niciun parametru al omului; captarea automată e oprită. Nimic de aici nu aruncă.
 */
import { adresaFaraSecrete } from '@/lib/analytics/adresa-fara-secrete'
import { APP_HOST } from '@/lib/brand'
import { citesteAcord } from '@/lib/masurare/acord'
import { CHEI_UTM } from '@/lib/masurare/sursa'
import { CHEIE_NU_NUMARA } from '@/lib/masurare/trimite'
import { citesteCheie } from '@/lib/storage/chei'

export const PIXEL_ID = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '').trim()
export const SCRIPT_PIXEL = 'https://connect.facebook.net/en_US/fbevents.js'

export type EvenimentPixel = 'PageView' | 'Lead' | 'CompleteRegistration'

export function pixelConfigurat(id: string = PIXEL_ID): boolean {
  return /^\d{5,20}$/.test(id)
}

const PERMISE_IN_ADRESA = new Set<string>([...CHEI_UTM, 'utm_term', 'fbclid', 'mode', 'demo'])

/** Pixelul citește singur adresa paginii: nu pornește pe una cu coduri sau tokenuri în ea. */
function adresaCurata(text: string): boolean {
  const adresa = new URL(text)
  if ([...adresa.searchParams.keys()].some((cheie) => !PERMISE_IN_ADRESA.has(cheie))) return false
  if (adresa.hash.includes('=')) return false
  return new URL(adresaFaraSecrete(text)).pathname === adresa.pathname
}

export function adresaPotrivitaPentruMeta(adresa: string, referrer: string): boolean {
  try {
    if (!adresaCurata(adresa)) return false
    // Pagina de dinainte contează doar dacă e de la noi: de acolo pot veni tokenuri.
    if (referrer && new URL(referrer).origin === new URL(adresa).origin) return adresaCurata(referrer)
    return true
  } catch {
    return false
  }
}

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void
  queue: unknown[][]
  push?: Fbq
  loaded?: boolean
  version?: string
  disablePushState?: boolean
}

declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

function pornestePixelul(): Fbq {
  if (window.fbq) return window.fbq
  const fbq = ((...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args)
    else fbq.queue.push(args)
  }) as Fbq
  fbq.queue = []
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  // Fără `PageView` automat la navigarea din aplicație: ar pleca și de pe paginile private.
  fbq.disablePushState = true
  window.fbq = fbq
  window._fbq = fbq
  const script = document.createElement('script')
  script.async = true
  script.src = SCRIPT_PIXEL
  document.head.appendChild(script)
  fbq('set', 'autoConfig', false, PIXEL_ID)
  fbq('init', PIXEL_ID)
  return fbq
}

/** `true` = evenimentul a fost dat pixelului. */
export function trimitePixel(eveniment: EvenimentPixel): boolean {
  try {
    if (typeof window === 'undefined' || !pixelConfigurat()) return false
    if (citesteAcord().marketing !== 'da') return false
    if (window.location.host !== APP_HOST || citesteCheie(CHEIE_NU_NUMARA) === '1') return false
    if (!adresaPotrivitaPentruMeta(window.location.href, document.referrer)) return false
    const fbq = pornestePixelul()
    fbq('consent', 'grant')
    fbq('track', eveniment)
    return true
  } catch {
    return false
  }
}

/** „Refuz” după „Accept”: pixelul deja încărcat nu mai trimite, iar cookie-urile lui se șterg. */
export function opresteaPixelul(): void {
  if (typeof window === 'undefined' || !window.fbq) return
  window.fbq('consent', 'revoke')
  const domeniu = window.location.hostname.split('.').slice(-2).join('.')
  for (const nume of ['_fbp', '_fbc']) {
    document.cookie = `${nume}=; Max-Age=0; path=/`
    document.cookie = `${nume}=; Max-Age=0; path=/; domain=.${domeniu}`
  }
}
