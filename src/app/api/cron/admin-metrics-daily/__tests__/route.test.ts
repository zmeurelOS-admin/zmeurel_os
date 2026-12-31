import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const apeluri: string[] = []
const zile: unknown[] = []
let raspunsuri: Record<string, { data: unknown; error: unknown }> = {}
const stergere = vi.fn(async () => ({ error: null }))

vi.mock('@/lib/supabase/admin', () => ({
  getSupabaseAdmin: () => ({
    rpc: async (nume: string, args?: { p_date?: string }) => {
      apeluri.push(nume)
      if (args?.p_date) zile.push(args.p_date)
      const raspuns = raspunsuri[nume] ?? (nume === 'curata_incercarile_de_cont' ? { data: 0, error: null } : undefined)
      if (!raspuns) throw new Error(`fără răspuns pentru ${nume}`)
      return raspuns
    },
    from: (tabel: string) => ({
      delete: () => ({
        lt: () => {
          apeluri.push(`delete:${tabel}`)
          return stergere()
        },
      }),
    }),
  }),
}))
const captureApiError = vi.fn()
vi.mock('@/lib/monitoring/report-error', () => ({ captureApiError: (...a: unknown[]) => captureApiError(...a) }))

import { GET } from '../route'

const cerere = () => new Request('http://localhost/api/cron/admin-metrics-daily', { headers: { authorization: 'Bearer secret-de-test' } })
const curatat = { data: { vizite: 1, erori: 2 }, error: null }
const scris = { data: { date: '2026-12-29' }, error: null }
const pasiRaportati = () => captureApiError.mock.calls.map((apel) => (apel[1] as { tags: { pas: string } }).tags.pas)

describe('/api/cron/admin-metrics-daily', () => {
  beforeEach(() => {
    apeluri.length = 0
    zile.length = 0
    captureApiError.mockClear()
    stergere.mockClear()
    vi.stubEnv('CRON_SECRET', 'secret-de-test')
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('scrie ziua de ieri, după ora României, și când în UTC e încă alaltăieri', async () => {
    raspunsuri = { curata_masurarea: curatat, refresh_tenant_metrics_daily: scris }
    vi.useFakeTimers()
    // 30 decembrie, 00:30 în România (29 decembrie în UTC): ieri e 29.
    vi.setSystemTime(new Date('2026-12-29T22:30:00Z'))
    const raspuns = await GET(cerere())
    expect(raspuns.status).toBe(200)
    expect(zile).toEqual(['2026-12-29'])
    expect((await raspuns.json()).metrici).toMatchObject({ ok: true, zi: '2026-12-29' })
  })

  it('o eroare la metrici: 500, raportată cu pasul, iar curățarea s-a făcut', async () => {
    raspunsuri = {
      curata_masurarea: curatat,
      refresh_tenant_metrics_daily: { data: null, error: { message: 'FORBIDDEN', code: 'P0001' } },
    }
    const raspuns = await GET(cerere())
    expect(raspuns.status).toBe(500)
    expect((await raspuns.json()).curatare).toEqual({ ok: true, sterse: { vizite: 1, erori: 2 } })
    expect(pasiRaportati()).toEqual(['metrici'])
  })

  it('o eroare la curățare nu oprește metricile, dar răspunsul e 500', async () => {
    raspunsuri = {
      curata_masurarea: { data: null, error: { message: 'boom', code: 'XX000' } },
      refresh_tenant_metrics_daily: scris,
    }
    const raspuns = await GET(cerere())
    expect(raspuns.status).toBe(500)
    expect(apeluri).toContain('refresh_tenant_metrics_daily')
    expect((await raspuns.json()).metrici).toMatchObject({ ok: true })
    expect(pasiRaportati()).toEqual(['curata_masurarea'])
  })

  it('un pas care aruncă nu îi oprește pe ceilalți', async () => {
    raspunsuri = { refresh_tenant_metrics_daily: scris }
    const raspuns = await GET(cerere())
    expect(raspuns.status).toBe(500)
    expect((await raspuns.json()).metrici).toMatchObject({ ok: true })
  })

  it('fără migrarea de măsurare nu raportează nimic', async () => {
    raspunsuri = {
      curata_masurarea: { data: null, error: { message: 'nu există', code: 'PGRST202' } },
      refresh_tenant_metrics_daily: scris,
    }
    const raspuns = await GET(cerere())
    expect(raspuns.status).toBe(200)
    expect((await raspuns.json()).curatare).toEqual({ ok: false, motiv: 'lipseste_migrarea' })
    expect(captureApiError).not.toHaveBeenCalled()
  })

  it('încercările de cont se curăță separat: o eroare acolo nu oprește restul, iar fără migrare nu se raportează', async () => {
    raspunsuri = {
      curata_masurarea: curatat,
      curata_incercarile_de_cont: { data: null, error: { message: 'boom', code: 'XX000' } },
      refresh_tenant_metrics_daily: scris,
    }
    const raspuns = await GET(cerere())
    expect(raspuns.status).toBe(500)
    expect(await raspuns.json()).toMatchObject({ curatare: { ok: true }, incercari: { ok: false }, metrici: { ok: true } })
    expect(pasiRaportati()).toEqual(['curata_incercarile_de_cont'])

    captureApiError.mockClear()
    raspunsuri.curata_incercarile_de_cont = { data: null, error: { message: 'nu există', code: 'PGRST202' } }
    expect((await GET(cerere())).status).toBe(200)
    expect(captureApiError).not.toHaveBeenCalled()
  })

  it('nu șterge nicio conversație AI', async () => {
    raspunsuri = { curata_masurarea: curatat, refresh_tenant_metrics_daily: scris }
    const raspuns = await GET(cerere())
    expect((await raspuns.json()).conversatiiAi).toEqual({ ok: true, motiv: 'oprit' })
    expect(stergere).not.toHaveBeenCalled()
    expect(apeluri.filter((apel) => apel.startsWith('delete:'))).toEqual([])
  })

  it('fără secret nu atinge baza', async () => {
    const raspuns = await GET(new Request('http://localhost/api/cron/admin-metrics-daily'))
    expect(raspuns.status).toBe(401)
    expect(apeluri).toEqual([])
  })
})
