import type { BrowserContext, Route } from '@playwright/test'

/**
 * Ecranele registrului de după migrarea `20261214100000_registru_incasari_plati.sql`, înainte ca ea să fie aplicată
 * (promptul 43): metoda și documentul în formulare, foaia rândului, antetul. Totul în browserul testului: citirile
 * reale, cu coloanele noi goale; orice scriere e oprită aici și nu ajunge la bază.
 */
const NOI: Record<string, readonly string[]> = {
  cheltuieli_diverse: ['document_tip', 'document_nr'],
  investitii: ['metoda_plata', 'document_tip', 'document_nr'],
  vanzari_butasi_plati: ['metoda', 'document_tip', 'document_nr'],
  farmer_legal_docs: ['registru_denumire', 'adresa_sediu'],
}
const RPC_CITIRE = /^(get_|stoc_|magazie_(stoc|miscari_produs|iesiri_aplicari)|comenzi_stare_plata|bucharest_today|is_|operator_can_)/
const ANTETE = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'content-type': 'application/json; charset=utf-8' }

export interface ScriereOprita {
  cale: string
  /** Antetul cu metoda de plată. */
  metoda: string | null
  corp: Record<string, unknown> | null
}

export async function simuleazaRegistru(context: BrowserContext): Promise<ScriereOprita[]> {
  const oprite: ScriereOprita[] = []
  const raspunde = (route: Route, date: unknown, status = 200) => route.fulfill({ status, headers: ANTETE, body: JSON.stringify(date) }).catch(() => undefined)
  await context.route('**/rest/v1/**', async (route) => {
    const cerere = route.request()
    const url = new URL(cerere.url())
    const cale = url.pathname.split('/rest/v1/')[1] ?? ''
    const select = url.searchParams.get('select') ?? ''
    const metoda = cerere.method()
    if (metoda === 'HEAD' || metoda === 'OPTIONS' || (cale.startsWith('rpc/') && RPC_CITIRE.test(cale.slice(4)))) return route.fallback().catch(() => undefined)
    if (metoda !== 'GET') {
      if (cale !== 'analytics_events') oprite.push({ cale, metoda: cerere.headers()['x-caiet-metoda'] ?? null, corp: cerere.postDataJSON() as Record<string, unknown> | null })
      return cale === 'analytics_events' ? raspunde(route, [], 201) : raspunde(route, { code: 'SIMULAT', message: 'Scriere oprită în test' }, 400)
    }
    if (cale === 'vanzari_incasari') return raspunde(route, [])
    const noi = NOI[cale]
    if (!noi || !noi.some((coloana) => select.split(',').includes(coloana))) return route.fallback().catch(() => undefined)
    const ramase = select.split(',').filter((coloana) => !noi.includes(coloana))
    if (ramase.length === 0) return raspunde(route, [])
    url.searchParams.set('select', ramase.join(','))
    const raspuns = await route.fetch({ url: url.toString() }).catch(() => null)
    if (!raspuns?.ok()) return route.fallback().catch(() => undefined)
    const goale = Object.fromEntries(noi.filter((coloana) => select.includes(coloana)).map((coloana) => [coloana, null]))
    const date = (await raspuns.json()) as Record<string, unknown> | Record<string, unknown>[]
    return raspunde(route, Array.isArray(date) ? date.map((rand) => ({ ...rand, ...goale })) : { ...date, ...goale })
  })
  return oprite
}
