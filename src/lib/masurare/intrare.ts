/**
 * Cum a intrat omul pe pagina deschisă acum, ținut doar în memorie (nimic în browser). Fără acord, `utm_*` merg mai
 * departe doar prin adresă, în linkurile interne și la trecerile cu pagină nouă (`cuSursa`), până la contul nou.
 */
import { adaugaUtm, areUtm, referrerDeBaza, utmDin, type Utm } from './sursa'

interface Intrare {
  utm: Utm
  referrer: string
  pagina: string
  data: string
}

let intrare: Intrare | null = null

export function tineIntrarea(): Intrare | null {
  if (typeof window === 'undefined') return null
  const utm = utmDin(window.location.search)
  if (!intrare) {
    intrare = {
      utm,
      referrer: referrerDeBaza(document.referrer, window.location.host),
      pagina: window.location.pathname,
      data: new Date().toISOString(),
    }
  } else if (!areUtm(intrare.utm) && areUtm(utm)) {
    intrare = { ...intrare, utm }
  }
  return intrare
}

export function utmCurente(): Utm {
  return tineIntrarea()?.utm ?? {}
}

/** `href` cu sursa vizitei în adresă (pentru linkurile interne și `window.location.assign`). */
export function cuSursa(href: string): string {
  if (typeof window === 'undefined') return href
  return adaugaUtm(href, utmCurente(), window.location.origin)
}

export function __uitaIntrareaPentruTeste() {
  intrare = null
}
