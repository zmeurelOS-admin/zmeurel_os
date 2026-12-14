/* @vitest-environment node */

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Propunere } from '@/lib/propuneri/schema'

import { createPropuneriHandler, type PropuneriDeps } from '../propuneri-handler'

// Ferma din testele de aici are AI (refuzul e verificat în `src/lib/ai/__tests__/ferme-permise.test.ts`).
vi.mock('@/lib/ai/ferme-permise', async (original) => ({
  ...(await original<typeof import('@/lib/ai/ferme-permise')>()),
  fermaArePermisAI: () => true,
}))

const propunere: Propunere = {
  fel: 'cheltuiala',
  text: 'am dat 200 lei pe motorină',
  data: null,
  persoana: null,
  parcele: [],
  produse: [],
  cantitate: null,
  unitate: null,
  calitate: null,
  suma: 200,
  suma_fel: 'neclar',
  plata: null,
  lucrare: null,
  nota: null,
  neclare: [],
}

function deps(peste: { limita?: unknown; user?: null; actor?: null; genereaza?: unknown } = {}) {
  const rpc = vi.fn(async () => ({ data: peste.limita ?? { allowed: true }, error: null }))
  const genereaza = vi.fn(async () => peste.genereaza ?? { ok: true, date: { propuneri: [propunere] }, model: 'm', tokeni: {} })
  const handler = createPropuneriHandler({
    createClient: (async () => ({
      auth: { getUser: async () => ({ data: { user: peste.user === null ? null : { id: 'u1' } }, error: null }) },
      rpc,
    })) as unknown as PropuneriDeps['createClient'],
    resolveActor: async () => (peste.actor === null ? null : { userId: 'u1', email: null, tenantId: 't1', isOwner: true, access: [] }),
    genereaza: genereaza as unknown as PropuneriDeps['genereaza'],
    azi: () => '2026-12-14',
  })
  return { handler, rpc, genereaza }
}

const cerere = (fraza: unknown = 'am dat 200 lei pe motorină', origin = 'http://localhost') =>
  new Request('http://localhost/api/propuneri', { method: 'POST', body: JSON.stringify({ fraza }), headers: { origin, 'content-type': 'application/json' } })

afterEach(() => vi.restoreAllMocks())

describe('/api/propuneri', () => {
  it('întoarce propunerile; la model pleacă doar fraza și ziua', async () => {
    const { handler, rpc, genereaza } = deps()
    const raspuns = await handler(cerere())
    expect(await raspuns.json()).toEqual({ ok: true, propuneri: [propunere], taiate: false })
    expect(rpc).toHaveBeenCalledWith('check_and_log_ai_usage', { p_user_id: 'u1', p_tenant_id: 't1', p_feature: 'propuneri' })
    const trimis = (genereaza.mock.calls[0] as unknown as [{ mesaje: unknown; system: string }])[0]
    expect(trimis.mesaje).toEqual([{ role: 'user', content: 'am dat 200 lei pe motorină' }])
    expect(trimis.system).toContain('2026-12-14')
    expect(trimis.system).not.toMatch(/t1|u1/)
  })

  it('cel mult 12 propuneri, cu semn că s-a tăiat', async () => {
    const { handler } = deps({ genereaza: { ok: true, date: { propuneri: Array.from({ length: 15 }, () => propunere) }, model: 'm' } })
    const corp = await (await handler(cerere())).json()
    expect(corp.propuneri).toHaveLength(12)
    expect(corp.taiate).toBe(true)
  })

  it('refuză: fără cont, fără fermă, altă origine, frază goală sau prea lungă; modelul nu e chemat', async () => {
    const cazuri: Array<[ReturnType<typeof deps>, Request, number]> = [
      [deps({ user: null }), cerere(), 401],
      [deps({ actor: null }), cerere(), 403],
      [deps(), cerere('am dat 200', 'https://alt-site.ro'), 403],
      [deps(), cerere('  '), 400],
      [deps(), cerere('a'.repeat(1501)), 400],
      [deps(), cerere(12), 400],
    ]
    for (const [{ handler, genereaza }, request, status] of cazuri) {
      expect((await handler(request)).status).toBe(status)
      expect(genereaza).not.toHaveBeenCalled()
    }
  })

  it('limita atinsă și limita indisponibilă', async () => {
    const limitat = deps({ limita: { allowed: false, retry_after_seconds: 60 } })
    const raspuns = await limitat.handler(cerere())
    expect(raspuns.status).toBe(429)
    expect((await raspuns.json()).error.message).toBe('Ai trimis multe fraze. Mai încearcă peste un minut.')
    expect(limitat.genereaza).not.toHaveBeenCalled()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await deps({ limita: {} }).handler(cerere())).status).toBe(503)
  })

  it.each([
    [{ ok: false, motiv: 'timp', model: 'm' }, 504],
    [{ ok: false, motiv: 'fara_cheie', model: 'm' }, 502],
    [{ ok: false, motiv: 'raspuns_invalid', model: 'm' }, 422],
    [{ ok: true, date: { propuneri: [] }, model: 'm' }, 422],
  ])('eroarea modelului (%#)', async (genereaza, status) => {
    expect((await deps({ genereaza }).handler(cerere())).status).toBe(status)
  })
})
