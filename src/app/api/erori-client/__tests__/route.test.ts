import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/api/erori-client/route'

const rpc = vi.fn(async () => ({ data: true, error: null as unknown }))
const getUser = vi.fn(async () => ({ data: { user: null as { id: string } | null } }))
const capture = vi.fn()
vi.mock('@/lib/supabase/admin', () => ({
  createServiceRoleClient: () => ({
    rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { tenant_id: 'ferma-1' } }) }) }) }),
  }),
}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser } }) }))
vi.mock('@/lib/monitoring/report-error', () => ({ captureApiError: (...args: unknown[]) => capture(...args) }))

const UA = 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36'

function cerere(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/erori-client', {
    method: 'POST',
    headers: { origin: 'http://localhost:3000', host: 'localhost:3000', 'user-agent': UA, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const bun = {
  sesiune: 'abcdefgh-123',
  sursa: 'ecran',
  mesaj: 'client "Ion" ion@example.test',
  stack: 'Error\n    at f (/x.js:1:1)',
  pagina: '/parcele/11111111-2222-4333-8444-555555555555',
  build: 'abc123<script>',
}
const trimis = () => (rpc.mock.calls[0] as unknown as [string, Record<string, never>])[1]

beforeEach(() => {
  rpc.mockClear()
  capture.mockClear()
  getUser.mockResolvedValue({ data: { user: null } })
  vi.stubEnv('VERCEL_ENV', '')
  vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', '')
  vi.stubEnv('MASURARE_LOCAL', '1')
})

afterEach(() => vi.unstubAllEnvs())

describe('POST /api/erori-client (promptul 50)', () => {
  it('curăță din nou pe server și nu crede clientul', async () => {
    expect((await POST(cerere(bun))).status).toBe(204)
    expect(rpc).toHaveBeenCalledWith('noteaza_eroare_client', expect.anything())
    expect(trimis().p_eroare).toMatchObject({
      mesaj: 'client "…" [REDACTED_EMAIL]',
      pagina: '/parcele/[id]',
      build: 'abc123script',
      browser: 'Android · Chrome 131',
    })
    expect(trimis()).not.toHaveProperty('p_user')
  })

  it('pune omul și ferma din sesiune, nu din cerere', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    await POST(cerere({ ...bun, user_id: 'altul', tenant_id: 'alta' }))
    expect(trimis()).toMatchObject({ p_user: 'u1', p_tenant: 'ferma-1' })
  })

  it('refuză altă origine, o sursă necunoscută, o sesiune stricată, o cerere uriașă; zgomotul și robotul nu se scriu', async () => {
    expect((await POST(cerere(bun, { origin: 'https://altcineva.ro' }))).status).toBe(403)
    expect((await POST(cerere({ ...bun, sursa: 'altceva' }))).status).toBe(400)
    expect((await POST(cerere({ ...bun, sesiune: 'x' }))).status).toBe(400)
    expect((await POST(cerere({ ...bun, stack: 'a'.repeat(9000) }))).status).toBe(400)
    expect((await POST(cerere({ ...bun, mesaj: 'Script error.' }))).status).toBe(204)
    await POST(cerere(bun, { 'user-agent': 'Googlebot/2.1' }))
    expect(rpc).not.toHaveBeenCalled()
  })

  it('local fără MASURARE_LOCAL nu scrie; fără migrare nu raportează', async () => {
    vi.stubEnv('MASURARE_LOCAL', '')
    await POST(cerere(bun))
    expect(rpc).not.toHaveBeenCalled()
    vi.stubEnv('MASURARE_LOCAL', '1')
    rpc.mockResolvedValueOnce({ data: null as never, error: { code: 'PGRST202' } })
    expect((await POST(cerere(bun))).status).toBe(204)
    expect(capture).not.toHaveBeenCalled()
  })
})
