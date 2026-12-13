import type { BrowserContext, Route } from '@playwright/test'

/**
 * Coloanele migrării `20261215100000` simulate în browserul testului, cât ea nu e aplicată: estimarea
 * (`configurari_parcela_sezon`) și parcela pe cheltuieli. Estimările rămân în memoria testului; cheltuiala se scrie în
 * demo fără `parcela_id`, iar parcela ei se ține minte aici. Citirile făcute pe server nu sunt atinse.
 * Pornit doar cu `PARCELE_SIMULAT=1`.
 */
const ANTETE = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'content-type': 'application/json; charset=utf-8' }
const COLOANE_ESTIMARE = /estimare_kg|nr_plante_sezon|data_recolta_an1/

type Rand = Record<string, unknown>

const raspunde = (route: Route, date: unknown, status = 200) =>
  route.fulfill({ status, headers: ANTETE, body: JSON.stringify(date) }).catch(() => undefined)
const lasa = (route: Route) => route.fallback().catch(() => undefined)

export async function simuleazaParcele(context: BrowserContext): Promise<void> {
  const estimari = new Map<string, Rand>()
  const parcelaCheltuielii = new Map<string, string | null>()
  const cuParcela = (rand: Rand) => ({ ...rand, parcela_id: parcelaCheltuielii.get(String(rand.id)) ?? null })

  await context.route('**/rest/v1/**', async (route) => {
    const cerere = route.request()
    const url = new URL(cerere.url())
    const tabel = url.pathname.split('/rest/v1/')[1] ?? ''
    const metoda = cerere.method()
    const select = url.searchParams.get('select') ?? ''

    // Verificarea structurii într-o singură cerere: refuzată, ca grupurile să se verifice pe rând.
    if (tabel === 'tenants' && /estimare_kg|parcela_id/.test(select)) return raspunde(route, { code: '42703', message: 'column does not exist' }, 400)

    if (tabel === 'configurari_parcela_sezon') {
      if (metoda === 'GET' && COLOANE_ESTIMARE.test(select)) return raspunde(route, select === 'estimare_kg' ? [] : [...estimari.values()])
      if (metoda === 'POST') {
        const corp = cerere.postDataJSON() as Rand
        if (!COLOANE_ESTIMARE.test(Object.keys(corp).join(','))) return lasa(route)
        const cheie = `${corp.parcela_id}:${corp.an}`
        estimari.set(cheie, { estimare_kg: null, estimare_kg_an2: null, estimare_kg_an1: null, nr_plante_sezon: null, data_recolta_an1: null, ...estimari.get(cheie), ...corp })
        return route.fulfill({ status: 201, headers: ANTETE, body: '' }).catch(() => undefined)
      }
      return lasa(route)
    }

    if (tabel === 'cheltuieli_diverse') {
      if (metoda === 'GET') {
        if (select === 'parcela_id') return raspunde(route, [])
        const coloane = select.split(',').map((coloana) => coloana.trim())
        if (!coloane.includes('parcela_id') && select !== '*') return lasa(route)
        url.searchParams.set('select', coloane.filter((coloana) => coloana !== 'parcela_id').join(',') || '*')
        const raspuns = await route.fetch({ url: url.toString() }).catch(() => null)
        if (!raspuns?.ok()) return lasa(route)
        const date = (await raspuns.json()) as Rand[]
        return raspunde(route, date.map(cuParcela))
      }
      if (metoda === 'POST' || metoda === 'PATCH') {
        const corp = cerere.postDataJSON() as Rand
        if (!('parcela_id' in corp)) return lasa(route)
        const { parcela_id, ...rest } = corp
        const raspuns = await route.fetch({ postData: JSON.stringify(rest) }).catch(() => null)
        if (!raspuns?.ok()) return lasa(route)
        const date = (await raspuns.json()) as Rand | Rand[]
        const rand = Array.isArray(date) ? date[0] : date
        if (rand) parcelaCheltuielii.set(String(rand.id), (parcela_id as string | null) ?? null)
        return raspunde(route, Array.isArray(date) ? date.map(cuParcela) : cuParcela(date), raspuns.status())
      }
    }
    return lasa(route)
  })
}
