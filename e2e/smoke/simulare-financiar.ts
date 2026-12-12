import type { BrowserContext, Route } from '@playwright/test'

/**
 * Răspunsuri simulate pentru ecranele financiare care apar abia după migrările promptului 40 (`20261212100000`,
 * `20261212110000`, `20261212120000`): „Recurente”, „Pune prețul”, pragurile de preț, „Pierdere” la comandă, „Ce tarif
 * are X?”. Doar ca să li se poată măsura densitatea și textul înainte ca migrările să fie aplicate.
 *
 * Pornit DOAR cu `FINANCIAR_SIMULAT=1` (implicit oprit: testele văd baza așa cum e). Totul se întâmplă în browserul
 * testului (interceptarea cererilor din Playwright): citirile primesc coloanele lipsă peste rândurile demo-ului, iar
 * orice scriere (`POST` / `PATCH` / `DELETE` pe tabele, RPC-urile care scriu) e oprită aici și nu ajunge la bază.
 * Raportul anual se citește pe server, deci nu e atins de simulare.
 */
export const FINANCIAR_SIMULAT = process.env.FINANCIAR_SIMULAT === '1'

/** RPC-urile care doar citesc; restul se opresc. */
const RPC_CITIRE = /^(get_|stoc_|magazie_(stoc|miscari_produs|iesiri_aplicari)|comenzi_stare_plata|bucharest_today|is_|operator_can_)/

const REGULI = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'] as const

const ANTETE = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'content-type': 'application/json; charset=utf-8' }
const raspunde = (route: Route, date: unknown, status = 200) =>
  route.fulfill({ status, headers: ANTETE, body: JSON.stringify(date) }).catch(() => undefined)

const lasa = (route: Route) => route.fallback().catch(() => undefined)

type Rand = Record<string, unknown>

/** Cererea reală, cu altă adresă (doar citire); `null` dacă nu a mers sau nu e o listă. */
async function citeste(route: Route, url: URL): Promise<Rand[] | null> {
  // Pagina s-a închis cu cererea în zbor: `null`, fără eroarea Playwright (care ar scrie antetele sesiunii în jurnal).
  const raspuns = await route.fetch({ url: url.toString() }).catch(() => null)
  if (!raspuns?.ok()) return null
  const date: unknown = await raspuns.json().catch(() => null)
  if (Array.isArray(date)) return date as Rand[]
  return date && typeof date === 'object' ? [date as Rand] : null
}

const faraColoane = (select: string, scoase: readonly string[]) =>
  select
    .split(',')
    .filter((coloana) => !scoase.includes(coloana.trim()))
    .join(',')

/** Două comenzi livrate, aceleași oricare listă se citește prima: cele mai mici două id-uri. */
const primeleDoua = (iduri: readonly unknown[]) =>
  [...new Set(iduri.filter(Boolean).map(String))].sort().slice(0, 2)

export interface JurnalSimulare {
  /** Scrierile oprite în browser (nu au ajuns la bază). */
  oprite: string[]
}

export async function simuleazaFinanciar(context: BrowserContext, an: number): Promise<JurnalSimulare> {
  const jurnal: JurnalSimulare = { oprite: [] }

  await context.route('**/rest/v1/**', async (route) => {
    const cerere = route.request()
    const url = new URL(cerere.url())
    const cale = url.pathname.split('/rest/v1/')[1] ?? ''
    const metoda = cerere.method()
    const select = url.searchParams.get('select') ?? ''

    if (cale.startsWith('rpc/')) {
      if (RPC_CITIRE.test(cale.slice(4))) return lasa(route)
      jurnal.oprite.push(`${metoda} ${cale}`)
      return raspunde(route, { code: 'SIMULAT', message: 'Scriere oprită în test' }, 400)
    }
    if (metoda === 'HEAD' || metoda === 'OPTIONS') return lasa(route)
    if (metoda !== 'GET') {
      jurnal.oprite.push(`${metoda} ${cale}`)
      // Analytics e „trimite și uită”; restul primesc o eroare clară.
      return cale === 'analytics_events' ? raspunde(route, [], 201) : raspunde(route, { code: 'SIMULAT', message: 'Scriere oprită în test' }, 400)
    }

    // Verificarea structurii (`schema-features`): într-o cerere, prin `tenants`, sau pe rând.
    if (cale === 'tenants' && /tenant_settings\(|cheltuieli_diverse\(/.test(select)) return raspunde(route, [])
    if (['auto_cheie', 'regula_recurenta_id', 'pret_prag_minim_lei_kg'].includes(select)) return raspunde(route, [])

    if (cale === 'tenant_settings' && select.includes('pret_prag_')) {
      url.searchParams.set('select', faraColoane(select, ['pret_prag_minim_lei_kg', 'pret_prag_maxim_lei_kg']))
      const randuri = await citeste(route, url)
      if (!randuri) return lasa(route)
      const cuPraguri = randuri.map((rand) => ({ ...rand, pret_prag_minim_lei_kg: 20, pret_prag_maxim_lei_kg: 60 }))
      return raspunde(route, /vnd\.pgrst\.object/.test(cerere.headers()['accept'] ?? '') ? cuPraguri[0] : cuPraguri)
    }

    if (cale === 'cheltuieli_recurente') {
      return raspunde(route, [
        { id: REGULI[0], categorie: 'Combustibil', descriere: 'Motorină pentru livrări și transportul culegătorilor', furnizor: 'Benzinăria', an, mod: 'lunar', valori_luni: [600, 600, 700, 700, 800, 900, 1400, 1400, 1100, 900, 700, 600], suma_anuala: null },
        { id: REGULI[1], categorie: 'Curent', descriere: 'Curent', furnizor: null, an, mod: 'anual', valori_luni: Array.from({ length: 12 }, () => 100), suma_anuala: 1200 },
      ])
    }
    if (cale === 'cheltuieli_diverse' && url.searchParams.has('regula_recurenta_id')) {
      url.searchParams.delete('regula_recurenta_id')
      url.searchParams.set('select', faraColoane(select, ['regula_recurenta_id']))
      const randuri = (await citeste(route, url)) ?? []
      // Primele două cheltuieli ale demo-ului poartă eticheta „recurentă”.
      return raspunde(route, randuri.slice(0, 2).map((rand) => ({ ...rand, regula_recurenta_id: REGULI[0] })))
    }

    if (cale === 'vanzari' && select.includes('pret_lei_kg')) {
      const randuri = await citeste(route, url)
      if (!randuri) return lasa(route)
      // Vânzările celor două comenzi alese mai jos: prima „fără preț”, a doua dar.
      const alese = primeleDoua(randuri.map((rand) => rand.comanda_id))
      const schimbate = randuri.map((rand) => (alese.includes(String(rand.comanda_id)) ? { ...rand, pret_lei_kg: 0 } : rand))
      return raspunde(route, schimbate)
    }
    if (cale === 'comenzi' && select.includes('order_kind')) {
      const randuri = await citeste(route, url)
      if (!randuri) return lasa(route)
      const alese = primeleDoua(randuri.filter((rand) => rand.status === 'livrata').map((rand) => rand.id))
      const schimbate = randuri.map((rand) =>
        alese.includes(String(rand.id)) ? { ...rand, pret_per_kg: 0, total: 0, ...(String(rand.id) === alese[1] ? { order_kind: 'cadou' } : {}) } : rand,
      )
      return raspunde(route, schimbate)
    }
    // Primul culegător fără tarif: la recoltare apare „Ce tarif are X?”.
    if (cale === 'culegatori' && select.includes('tarif_lei_kg')) {
      const randuri = await citeste(route, url)
      if (!randuri) return lasa(route)
      return raspunde(route, randuri.map((rand, index) => (index === 0 ? { ...rand, tarif_lei_kg: 0 } : rand)))
    }
    return lasa(route)
  })
  return jurnal
}
