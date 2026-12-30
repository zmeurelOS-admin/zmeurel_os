import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const apeluri: string[] = []
let raspunsuri: Record<string, { data: unknown; error: unknown }> = {}
const stergere = vi.fn(async () => ({ error: null }))

vi.mock('@/lib/supabase/admin', () => ({
  getSupabaseAdmin: () => ({
    rpc: async (nume: string) => {
      apeluri.push(nume)
      return raspunsuri[nume]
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

describe('/api/cron/admin-metrics-daily', () => {
  beforeEach(() => {
    apeluri.length = 0
    captureApiError.mockClear()
    stergere.mockClear()
    vi.stubEnv('CRON_SECRET', 'secret-de-test')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('curăță tabelele de măsurare și când metricile pică; restul rămâne ca înainte', async () => {
    raspunsuri = {
      curata_masurarea: curatat,
      refresh_tenant_metrics_daily: { data: null, error: { message: 'FORBIDDEN', code: 'P0001' } },
    }
    const raspuns = await GET(cerere())
    expect(raspuns.status).toBe(500)
    expect((await raspuns.json()).curatare).toEqual({ ok: true, sterse: { vizite: 1, erori: 2 } })
    expect(apeluri).toEqual(['curata_masurarea', 'refresh_tenant_metrics_daily'])
    // Ștergerea conversațiilor AI intră în promptul 52: aici nu se pornește.
    expect(stergere).not.toHaveBeenCalled()
  })

  it('o eroare la curățare nu oprește metricile', async () => {
    raspunsuri = {
      curata_masurarea: { data: null, error: { message: 'boom', code: 'XX000' } },
      refresh_tenant_metrics_daily: { data: { date: '2027-01-01' }, error: null },
    }
    const raspuns = await GET(cerere())
    expect(raspuns.status).toBe(200)
    expect((await raspuns.json()).curatare).toEqual({ ok: false, motiv: 'eroare' })
    expect(captureApiError).toHaveBeenCalledTimes(1)
  })

  it('fără migrare nu raportează nimic', async () => {
    raspunsuri = {
      curata_masurarea: { data: null, error: { message: 'nu există', code: 'PGRST202' } },
      refresh_tenant_metrics_daily: { data: {}, error: null },
    }
    const raspuns = await GET(cerere())
    expect((await raspuns.json()).curatare).toEqual({ ok: false, motiv: 'lipseste_migrarea' })
    expect(captureApiError).not.toHaveBeenCalled()
  })

  it('fără secret nu atinge baza', async () => {
    const raspuns = await GET(new Request('http://localhost/api/cron/admin-metrics-daily'))
    expect(raspuns.status).toBe(401)
    expect(apeluri).toEqual([])
  })
})
