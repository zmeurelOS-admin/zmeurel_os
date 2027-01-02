// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { handleMeteoRequest } from '../meteo-handler'
import { locValid } from '../meteo-loc'

type Rand = Record<string, unknown>

const baza = vi.hoisted(() => ({
  utilizator: null as { id: string } | null,
  tabele: {} as Record<string, Array<Record<string, unknown>>>,
  citiri: [] as string[],
}))

/** Un client cât îi trebuie funcției: filtrele `eq`, `not null`, `or` (cache-ul la 0, 0) și `limit` se aplică pe rânduri. */
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: baza.utilizator } }) },
    from(tabel: string) {
      baza.citiri.push(tabel)
      let randuri = [...(baza.tabele[tabel] ?? [])]
      let scris: Rand | null = null
      const q = {
        select: () => q,
        order: () => q,
        gt: () => q,
        eq: (c: string, v: unknown) => ((randuri = randuri.filter((r) => r[c] === undefined || r[c] === v)), q),
        not: (c: string) => ((randuri = randuri.filter((r) => r[c] !== null && r[c] !== undefined)), q),
        or: (filtru: string) => {
          expect(filtru).toBe('lat.neq.0,lon.neq.0')
          randuri = randuri.filter((r) => r.lat !== 0 || r.lon !== 0)
          return q
        },
        limit: (n: number) => ((randuri = randuri.slice(0, n)), q),
        insert: (r: Rand) => ((scris = { id: 'nou', data_fetch: '2027-01-01T00:00:00Z', ...r }), q),
        maybeSingle: async () => ({ data: randuri[0] ?? null, error: null }),
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: scris ? [scris] : randuri, error: null }).then(ok),
      }
      return q
    },
  }),
}))

const cerute: Array<{ lat: string | null; lon: string | null }> = []
let vreme: Rand = {}
let prognoza: Rand = {}

beforeEach(() => {
  cerute.length = 0
  baza.utilizator = { id: 'u1' }
  baza.tabele = { profiles: [{ id: 'u1', tenant_id: 't1' }], tenant_settings: [], parcele: [], meteo_cache: [] }
  vreme = { main: { temp: 12, humidity: 60 }, wind: { speed: 2 }, weather: [{ icon: '01d', description: 'senin' }] }
  const maine = new Date(Date.now() + 86_400_000)
  maine.setUTCHours(9, 0, 0, 0)
  prognoza = { list: [{ dt: maine.getTime() / 1000, main: { temp_min: 3, temp_max: 9 }, weather: [{ id: 800, icon: '01d' }], pop: 0 }] }
  vi.stubGlobal('Deno', { env: { get: (n: string) => (n === 'SUPABASE_URL' ? 'http://x' : 'cheie') } })
  vi.stubGlobal('fetch', async (url: URL) => {
    if (url.pathname.endsWith('/weather')) cerute.push({ lat: url.searchParams.get('lat'), lon: url.searchParams.get('lon') })
    return new Response(JSON.stringify(url.pathname.endsWith('/weather') ? vreme : prognoza))
  })
})

const cere = async (corp: Rand = { tenant_id: 't1' }) => {
  // Fără utilizator, cererea vine de la server (cheia din mediu).
  const token = baza.utilizator ? 'token' : 'cheie'
  const raspuns = await handleMeteoRequest(
    new Request('http://x', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(corp) }),
  )
  return (await raspuns.json()) as Rand & { spray?: { canSpray: boolean; reason?: string } }
}

const setari = (lat: unknown, lon: unknown) => [{ tenant_id: 't1', latitudine_default: lat, longitudine_default: lon }]
const parcela = (lat: unknown, lon: unknown) => [{ tenant_id: 't1', latitudine: lat, longitudine: lon }]

describe('locul vremii', () => {
  it('setări fără loc + parcelă cu loc: vremea parcelei', async () => {
    baza.tabele.tenant_settings = setari(null, null)
    baza.tabele.parcele = parcela(47.6, 26.2)
    await cere()
    expect(cerute).toEqual([{ lat: '47.6', lon: '26.2' }])
  })

  it('fără niciunul: „fara_loc”, fără cerere la OpenWeather', async () => {
    baza.tabele.tenant_settings = setari(null, null)
    expect(await cere()).toEqual({ available: false, motiv: 'fara_loc' })
    expect(cerute).toEqual([])
  })

  it('cu amândouă: locul din setări', async () => {
    baza.tabele.tenant_settings = setari(45.1, 25.3)
    baza.tabele.parcele = parcela(47.6, 26.2)
    await cere()
    expect(cerute).toEqual([{ lat: '45.1', lon: '25.3' }])
  })

  it('0, 0 scris de om nu e un loc: se trece mai departe, și la parcele', async () => {
    baza.tabele.tenant_settings = setari(0, 0)
    baza.tabele.parcele = [...parcela(0, 0), ...parcela(47.6, 26.2)]
    await cere()
    expect(cerute).toEqual([{ lat: '47.6', lon: '26.2' }])
  })

  it('un rând vechi din cache, scris la 0, 0, nu se mai folosește', async () => {
    baza.tabele.meteo_cache = [{ tenant_id: 't1', lat: 0, lon: 0, current_temp: 28 }]
    baza.tabele.parcele = parcela(47.6, 26.2)
    const raspuns = await cere()
    expect(raspuns.source).toBe('fresh')
    expect(cerute).toEqual([{ lat: '47.6', lon: '26.2' }])
  })

  it.each([
    [null, null], ['', ''], ['  ', 26], [undefined, 26], [0, 0], [91, 10], [10, 181],
  ])('locValid(%s, %s) = null', (lat, lon) => {
    expect(locValid(lat, lon)).toBeNull()
  })

  it('ecuatorul și meridianul zero sunt locuri', () => {
    expect(locValid(0, 12)).toEqual({ lat: 0, lon: 12 })
    expect(locValid('47', 0)).toEqual({ lat: 47, lon: 0 })
  })
})

describe('cine primește locul', () => {
  beforeEach(() => {
    baza.tabele.tenant_settings = setari(45.1, 25.3)
  })

  it('utilizatorul autentificat: lat, lon și tenantId, ca până acum', async () => {
    expect(await cere()).toMatchObject({ available: true, lat: 45.1, lon: 25.3, tenantId: 't1' })
  })

  it.each([
    ['din bază', () => {}],
    ['din cache', () => (baza.tabele.meteo_cache = [{ tenant_id: 't1', lat: 45.1, lon: 25.3, current_temp: 4, data_fetch: '2027-01-01T00:00:00Z' }])],
  ])('fără utilizator (%s): vremea rămâne, locul și ferma nu', async (_nume, pregateste) => {
    pregateste()
    baza.utilizator = null
    const raspuns = await cere()
    expect(raspuns.available).toBe(true)
    expect(raspuns.fetchedAt).toBeDefined()
    expect(raspuns.current).toBeDefined()
    for (const cheie of ['lat', 'lon', 'tenantId']) expect(raspuns).not.toHaveProperty(cheie)
  })

  it('fără utilizator și fără fermă, cu coordonate în cerere: tot fără loc în răspuns', async () => {
    baza.utilizator = null
    const raspuns = await cere({ lat: 44, lon: 26 })
    expect(raspuns.available).toBe(true)
    expect(raspuns).not.toHaveProperty('lat')
  })
})

describe('sfatul de stropit', () => {
  beforeEach(() => {
    baza.tabele.tenant_settings = setari(45.1, 25.3)
  })

  it('cu toate valorile bune: bun de stropit', async () => {
    expect((await cere()).spray).toEqual({ canSpray: true })
  })

  it('o valoare lipsă nu e zero: fără temperatură, niciun sfat', async () => {
    vreme = { ...vreme, main: { humidity: 60 } }
    expect((await cere()).spray).toBeUndefined()
  })

  it('pragul vântului rămâne 15 km/h, chiar dacă restul lipsește', async () => {
    vreme = { wind: { speed: 5 } }
    expect((await cere()).spray).toEqual({ canSpray: false, reason: 'Vânt prea mare' })
  })
})

describe('cine are voie (promptul 57)', () => {
  const CHEIE_VECHE = 'eyJhbGciOi.eyJyb2xlIjoi.semnatura'
  const CHEIE_NOUA = 'sb_secret_abc123'

  beforeEach(() => {
    baza.utilizator = null
    baza.tabele.tenant_settings = setari(45.1, 25.3)
    baza.citiri = []
    const env: Record<string, string> = {
      SUPABASE_URL: 'http://x',
      SUPABASE_SERVICE_ROLE_KEY: CHEIE_VECHE,
      SUPABASE_SECRET_KEYS: JSON.stringify({ default: CHEIE_NOUA }),
      OPENWEATHERMAP_API_KEY: 'ow',
    }
    vi.stubGlobal('Deno', { env: { get: (n: string) => env[n] } })
  })

  const cu = (headers: Record<string, string>) =>
    handleMeteoRequest(new Request('http://x', { method: 'POST', headers, body: JSON.stringify({ tenant_id: 't1', lat: 44, lon: 26 }) }))

  it.each<[string, Record<string, string>]>([
    ['fără nimic', {}],
    ['cheia anon', { Authorization: 'Bearer eyJ.anon.x', apikey: 'eyJ.anon.x' }],
    ['cheia publicabilă', { apikey: 'sb_publishable_zz' }],
    ['un token inventat', { Authorization: 'Bearer inventat' }],
    ['aproape cheia de serviciu', { Authorization: `Bearer ${CHEIE_VECHE}x` }],
  ])('%s: 401, fără citiri și fără OpenWeather', async (_nume, headers) => {
    const jurnal = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const raspuns = await cu(headers)
    expect(raspuns.status).toBe(401)
    expect(baza.citiri).toEqual([])
    expect(cerute).toEqual([])
    // În jurnal, doar forma cheilor.
    const scris = JSON.stringify(jurnal.mock.calls)
    for (const valoare of Object.values(headers)) expect(scris).not.toContain(valoare.replace('Bearer ', ''))
    jurnal.mockRestore()
  })

  it.each<[string, Record<string, string>]>([
    ['cheia veche pe Authorization', { Authorization: `Bearer ${CHEIE_VECHE}` }],
    ['cheia veche pe apikey', { apikey: CHEIE_VECHE }],
    ['cheia nouă pe apikey', { apikey: CHEIE_NOUA }],
    ['cheia nouă pe amândouă', { Authorization: `Bearer ${CHEIE_NOUA}`, apikey: CHEIE_NOUA }],
  ])('serverul (%s): vremea, fără loc', async (_nume, headers) => {
    const raspuns = await cu(headers)
    expect(raspuns.status).toBe(200)
    const corp = (await raspuns.json()) as Rand
    expect(corp.available).toBe(true)
    expect(corp).not.toHaveProperty('lat')
  })

  it('OPTIONS trece fără cheie, cu aceleași antete CORS', async () => {
    const raspuns = await handleMeteoRequest(new Request('http://x', { method: 'OPTIONS' }))
    expect(raspuns.status).toBe(200)
    expect(raspuns.headers.get('Access-Control-Allow-Origin')).toBe('*')
  })
})
