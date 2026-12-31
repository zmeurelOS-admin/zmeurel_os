import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
const creeaza = vi.fn()
vi.mock('@/lib/supabase/admin', () => ({ createServiceRoleClient: () => ({ rpc, auth: { admin: { createUser: creeaza } } }) }))
const captureApiError = vi.fn()
vi.mock('@/lib/monitoring/report-error', () => ({ captureApiError: (...a: unknown[]) => captureApiError(...a) }))
vi.mock('@/lib/auth/ensure-tenant', () => ({ ensureTenantForUser: vi.fn(), normalizeFarmName: (nume: string) => nume || 'Ferma mea' }))

import { POST } from '@/app/api/auth/beta-signup/route'
import { __resetRateLimitForTests } from '@/lib/api/rate-limit'
import { amprentaRetelei, areLocContNou, reteauaCererii } from '@/lib/auth/limita-conturi'

const antete = (ip?: string) => new Headers(ip ? { 'x-forwarded-for': ip } : {})
const inscriere = (corp: object = { email: 'proba@example.test', password: 'parola-de-proba' }) =>
  POST(
    new Request('http://localhost/api/auth/beta-signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost', host: 'localhost', 'x-forwarded-for': '86.120.1.2' },
      body: JSON.stringify(corp),
    }),
  )

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: true, error: null })
  creeaza.mockReset().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
  captureApiError.mockClear()
  __resetRateLimitForTests()
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'cheie-de-test')
})
afterEach(() => vi.unstubAllEnvs())

describe('reteauaCererii', () => {
  it.each([
    ['86.120.1.2, 10.0.0.1', '86.120.1.2'],
    ['::ffff:86.120.1.2', '86.120.1.2'],
    ['2a02:2f0a:b10c:0d00:1:2:3:4', '2a02:2f0a:b10c:d00'],
    ['2a02:2f0a:b10c:d00:ffff::9', '2a02:2f0a:b10c:d00'],
    ['2a02:2f0a::1', '2a02:2f0a:0:0'],
    ['127.0.0.1', null],
    ['::1', null],
    ['192.168.1.5', null],
    ['altceva', null],
  ])('%s → %s', (ip, retea) => expect(reteauaCererii(antete(ip))).toBe(retea))
  it('fără antet', () => expect(reteauaCererii(antete())).toBeNull())
})

describe('areLocContNou', () => {
  it('trimite doar amprenta, niciodată adresa', async () => {
    await areLocContNou('demo', antete('86.120.1.2'))
    expect(rpc).toHaveBeenCalledWith('ia_loc_cont_nou', { p_fel: 'demo', p_amprenta: amprentaRetelei('86.120.1.2', 'cheie-de-test') })
    expect(JSON.stringify(rpc.mock.calls)).not.toContain('86.120')
    expect(amprentaRetelei('86.120.1.2', 'cheie-de-test')).toMatch(/^[0-9a-f]{32}$/)
    expect(amprentaRetelei('86.120.1.2', 'alta')).not.toBe(amprentaRetelei('86.120.1.2', 'cheie-de-test'))
  })
  it('refuză doar la un „nu” sigur', async () => {
    rpc.mockResolvedValue({ data: false, error: null })
    expect(await areLocContNou('cont', antete('86.120.1.2'))).toBe(false)
  })
  it.each([
    ['fără migrare', () => rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'nu există' } })],
    ['baza nu răspunde', () => rpc.mockRejectedValue(new TypeError('fetch failed'))],
  ])('%s: omul trece, eroarea se raportează fără adresă', async (_nume, pregateste) => {
    pregateste()
    expect(await areLocContNou('cont', antete('86.120.1.2'))).toBe(true)
    expect(captureApiError).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(captureApiError.mock.calls)).not.toContain('86.120')
  })
  it('local nu întreabă baza', async () => {
    expect(await areLocContNou('cont', antete('::1'))).toBe(true)
    expect(rpc).not.toHaveBeenCalled()
  })
})

describe('/api/auth/beta-signup', () => {
  it('peste limită: 429, cu ce să facă, fără cont', async () => {
    rpc.mockResolvedValue({ data: false, error: null })
    const raspuns = await inscriere()
    expect(raspuns.status).toBe(429)
    expect(JSON.stringify(await raspuns.json())).toMatch(/peste o oră/)
    expect(creeaza).not.toHaveBeenCalled()
  })
  it('un formular greșit nu consumă din limită', async () => {
    expect((await inscriere({ email: 'x', password: 'parola-de-proba' })).status).toBe(400)
    expect((await inscriere({ email: 'proba@example.test', password: 'scurt' })).status).toBe(400)
    expect(rpc).not.toHaveBeenCalled()
  })
  it('fără migrare contul se face', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'nu există' } })
    expect((await inscriere()).status).toBe(200)
  })
  it('mesajul brut al autentificării nu ajunge pe ecran, iar emailul nu ajunge în jurnal', async () => {
    creeaza.mockResolvedValue({ data: { user: null }, error: { code: 'unexpected_failure', message: 'Database error creating new user' } })
    const raspuns = await inscriere()
    expect(JSON.stringify(await raspuns.json())).toContain('Nu am putut face contul. Încearcă din nou.')
    expect(JSON.stringify(captureApiError.mock.calls)).not.toContain('proba@example.test')
  })
})
