/**
 * Sursa vizitei (promptul 50): ce luăm din adresă și cum o ducem mai departe. Funcții pure, testate.
 * `fbclid` și restul parametrilor nu se păstrează.
 */
export const CHEI_UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const

export type CheieUtm = (typeof CHEI_UTM)[number]
export type Utm = Partial<Record<CheieUtm, string>>

export const LUNGIME_UTM = 100
export const LUNGIME_ADRESA = 200

export function utmDin(search: string | URLSearchParams): Utm {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search
  const utm: Utm = {}
  for (const cheie of CHEI_UTM) {
    const valoare = params.get(cheie)?.trim().slice(0, LUNGIME_UTM)
    if (valoare) utm[cheie] = valoare
  }
  return utm
}

export function areUtm(utm: Utm): boolean {
  return CHEI_UTM.some((cheie) => Boolean(utm[cheie]))
}

/**
 * `href` cu `utm_*` puși în adresă, dacă e al aplicației (cale relativă sau aceeași origine) și n-are deja unul.
 * Adresele din afară (WhatsApp, Google, `mailto:`) rămân cum sunt.
 */
export function adaugaUtm(href: string, utm: Utm, origine: string): string {
  if (!areUtm(utm)) return href
  const relativ = href.startsWith('/') && !href.startsWith('//')
  let url: URL
  try {
    url = new URL(href, origine)
  } catch {
    return href
  }
  if (url.origin !== new URL(origine).origin) return href
  if (areUtm(utmDin(url.searchParams))) return href
  for (const cheie of CHEI_UTM) {
    const valoare = utm[cheie]
    if (valoare) url.searchParams.set(cheie, valoare)
  }
  return relativ ? `${url.pathname}${url.search}${url.hash}` : url.toString()
}

/** Doar adresa de bază a site-ului de unde a venit; al nostru nu se numără. */
export function referrerDeBaza(referrer: string | null | undefined, hostulNostru: string): string {
  if (!referrer) return ''
  try {
    const url = new URL(referrer)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    return url.host === hostulNostru ? '' : url.origin.slice(0, LUNGIME_ADRESA)
  } catch {
    return ''
  }
}

/** Prima vizită ținută în browser, cu acord. */
export interface SursaPastrata extends Utm {
  vizitator_id: string
  prima_vizita: string
  referrer?: string
  pagina_intrare?: string
}

export const ZILE_SURSA = 90

export function sursaExpirata(sursa: Pick<SursaPastrata, 'prima_vizita'>, acum: number = Date.now()): boolean {
  const data = Date.parse(sursa.prima_vizita)
  return !Number.isFinite(data) || acum - data > ZILE_SURSA * 86_400_000
}

export function parseazaSursa(text: string | null, acum: number = Date.now()): SursaPastrata | null {
  if (!text) return null
  try {
    const sursa = JSON.parse(text) as SursaPastrata
    if (typeof sursa?.vizitator_id !== 'string' || typeof sursa.prima_vizita !== 'string') return null
    return sursaExpirata(sursa, acum) ? null : sursa
  } catch {
    return null
  }
}
