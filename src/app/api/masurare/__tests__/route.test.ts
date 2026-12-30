import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/api/masurare/route'
import hosturi from '@/app/comanda/hosturi.json'

const rpc = vi.fn(async () => ({ data: true, error: null as unknown }))
const capture = vi.fn()
vi.mock('@/lib/supabase/admin', () => ({ createServiceRoleClient: () => ({ rpc }) }))
vi.mock('@/lib/monitoring/report-error', () => ({ captureApiError: (...args: unknown[]) => capture(...args) }))

const ID = '11111111-2222-4333-8444-555555555555'
const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'

function cerere(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/masurare', {
    method: 'POST',
    headers: { origin: 'http://localhost:3000', host: 'localhost:3000', 'user-agent': UA, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const bun = {
  vizitator: ID,
  eveniment: 'vizita',
  date: {
    pagina: '/?fbclid=1',
    utm_source: 'facebook',
    utm_campaign: 'test-unu',
    referrer: 'https://l.facebook.com/x?y=1',
    email: 'cineva@example.test',
  },
}

beforeEach(() => {
  rpc.mockClear()
  capture.mockClear()
  vi.stubEnv('VERCEL_ENV', '')
  vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', '')
  vi.stubEnv('MASURARE_LOCAL', '1')
})

afterEach(() => vi.unstubAllEnvs())

describe('POST /api/masurare (promptul 50)', () => {
  it('scrie doar câmpurile cunoscute, curățate', async () => {
    expect((await POST(cerere(bun))).status).toBe(204)
    expect(rpc).toHaveBeenCalledWith('noteaza_eveniment_vizitator', {
      p_vizitator: ID,
      p_eveniment: 'vizita',
      p_date: { utm_source: 'facebook', utm_campaign: 'test-unu', pagina: '/', referrer: 'https://l.facebook.com' },
    })
  })

  it('refuză altă origine, alte evenimente, un id stricat și o cerere uriașă', async () => {
    expect((await POST(cerere(bun, { origin: 'https://altcineva.ro' }))).status).toBe(403)
    expect((await POST(cerere({ ...bun, eveniment: 'altceva' }))).status).toBe(400)
    expect((await POST(cerere({ ...bun, vizitator: 'ion' }))).status).toBe(400)
    expect((await POST(cerere('nu e json'))).status).toBe(400)
    expect((await POST(cerere(JSON.stringify({ ...bun, date: { pagina: 'a'.repeat(5000) } })))).status).toBe(400)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('local și pe preview nu scrie fără MASURARE_LOCAL=1; în producție scrie', async () => {
    vi.stubEnv('MASURARE_LOCAL', '')
    expect((await POST(cerere(bun))).status).toBe(204)
    vi.stubEnv('VERCEL_ENV', 'preview')
    await POST(cerere(bun))
    expect(rpc).not.toHaveBeenCalled()
    vi.stubEnv('VERCEL_ENV', 'production')
    await POST(cerere(bun))
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('nu numără roboții, pagina afacerii și paginile excluse', async () => {
    await POST(cerere(bun, { 'user-agent': 'facebookexternalhit/1.1' }))
    await POST(cerere(bun, { host: hosturi.hosturiAfacere[0] }))
    await POST(cerere({ ...bun, date: { pagina: '/invite/secret' } }))
    expect(rpc).not.toHaveBeenCalled()
  })

  it('fără migrare răspunde 204 și nu raportează; altă eroare se raportează', async () => {
    rpc.mockResolvedValueOnce({ data: null as never, error: { code: 'PGRST202' } })
    expect((await POST(cerere(bun))).status).toBe(204)
    expect(capture).not.toHaveBeenCalled()
    rpc.mockResolvedValueOnce({ data: null as never, error: { code: '23514' } })
    expect((await POST(cerere(bun))).status).toBe(204)
    expect(capture).toHaveBeenCalledTimes(1)
  })
})
