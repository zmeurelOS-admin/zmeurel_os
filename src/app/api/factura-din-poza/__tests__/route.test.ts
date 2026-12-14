/* @vitest-environment node */

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { FacturaCitita } from '@/lib/factura/schema'

import { createFacturaHandler, MAX_OCTETI_POZA, type FacturaDeps } from '../factura-handler'

// Ferma din testele de aici are AI (refuzul e verificat în `src/lib/ai/__tests__/ferme-permise.test.ts`).
vi.mock('@/lib/ai/ferme-permise', async (original) => ({
  ...(await original<typeof import('@/lib/ai/ferme-permise')>()),
  fermaArePermisAI: () => true,
}))

const factura: FacturaCitita = {
  fel: 'factura',
  furnizor: 'Agrosem',
  data: '2026-12-01',
  numar: 'AG 1',
  moneda: 'RON',
  randuri: [{ denumire: 'Switch 1 kg', cantitate: 2, unitate: 'buc', pret_unitar: 300, valoare_fara_tva: 540, valoare_tva: 60, valoare_cu_tva: 600, neclar: false }],
  total_fara_tva: 540,
  total_tva: 60,
  total: 600,
}

const actor = (isOwner: boolean, scrie = true) => ({
  userId: 'u1',
  email: null,
  tenantId: 't1',
  isOwner,
  access: isOwner ? [] : [{ module: 'tratamente' as const, level: scrie ? ('write' as const) : ('read' as const) }],
})

function deps(peste: { limita?: unknown; owner?: boolean; scrie?: boolean; user?: string | null; genereaza?: unknown } = {}) {
  const rpc = vi.fn(async () => ({ data: peste.limita ?? { allowed: true }, error: null }))
  const genereaza = vi.fn(async () => peste.genereaza ?? { ok: true, date: factura, model: 'm', tokeni: {} })
  const handler = createFacturaHandler({
    createClient: (async () => ({
      auth: { getUser: async () => ({ data: { user: peste.user === null ? null : { id: 'u1' } }, error: null }) },
      rpc,
    })) as unknown as FacturaDeps['createClient'],
    resolveActor: async () => actor(peste.owner ?? true, peste.scrie ?? true),
    genereaza: genereaza as unknown as FacturaDeps['genereaza'],
  })
  return { handler, rpc, genereaza }
}

function cerere(poza: Blob | null = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), origin = 'http://localhost') {
  const form = new FormData()
  if (poza) form.set('poza', poza, 'poza.jpg')
  return new Request('http://localhost/api/factura-din-poza', { method: 'POST', body: form, headers: { origin } })
}

const corp = async (raspuns: Response) => (await raspuns.json()) as { ok: boolean; factura?: FacturaCitita; error?: { code: string; message: string } }

afterEach(() => vi.restoreAllMocks())

describe('/api/factura-din-poza', () => {
  it('proprietarul primește factura; la model pleacă doar poza și instrucțiunile', async () => {
    const { handler, rpc, genereaza } = deps()
    const raspuns = await handler(cerere())
    expect((await corp(raspuns)).factura).toEqual(factura)
    expect(rpc).toHaveBeenCalledWith('check_and_log_ai_usage', { p_user_id: 'u1', p_tenant_id: 't1', p_feature: 'factura_poza' })
    const trimis = (genereaza.mock.calls[0] as unknown as [{ mesaje: Array<{ content: Array<{ type: string; text?: string }> }>; system: string }])[0]
    expect(trimis.mesaje).toHaveLength(1)
    expect(trimis.mesaje[0].content.map((parte) => parte.type)).toEqual(['image', 'text'])
    expect(trimis.mesaje[0].content[1].text).toBe('Citește documentul din poză.')
    expect(trimis.system).not.toMatch(/t1|u1|Agrosem/)
  })

  it('operatorul cu „Scrie” pe Tratamente nu primește niciun preț', async () => {
    const { handler } = deps({ owner: false })
    const raspuns = await corp(await handler(cerere()))
    expect(raspuns.factura).toMatchObject({ total: null, total_tva: null, total_fara_tva: null })
    expect(raspuns.factura?.randuri[0]).toMatchObject({ cantitate: 2, pret_unitar: null, valoare_cu_tva: null, valoare_fara_tva: null, valoare_tva: null })
  })

  it('refuză: fără cont, fără drept, altă origine, fără poză, alt tip, prea mare; modelul nu e chemat', async () => {
    const cazuri: Array<[ReturnType<typeof deps>, Request, number]> = [
      [deps({ user: null }), cerere(), 401],
      [deps({ owner: false, scrie: false }), cerere(), 403],
      [deps(), cerere(undefined, 'https://alt-site.ro'), 403],
      [deps(), cerere(null), 400],
      [deps(), cerere(new Blob(['x'], { type: 'application/pdf' })), 415],
      [deps(), cerere(new Blob([new Uint8Array(MAX_OCTETI_POZA + 1)], { type: 'image/jpeg' })), 413],
    ]
    for (const [{ handler, genereaza }, request, status] of cazuri) {
      expect((await handler(request)).status).toBe(status)
      expect(genereaza).not.toHaveBeenCalled()
    }
  })

  it('limita atinsă spune în cât timp; limita care nu se poate verifica refuză', async () => {
    const limitat = deps({ limita: { allowed: false, retry_after_seconds: 340 } })
    const raspuns = await limitat.handler(cerere())
    expect(raspuns.status).toBe(429)
    expect(raspuns.headers.get('Retry-After')).toBe('340')
    expect((await corp(raspuns)).error?.message).toBe('Ai citit multe poze. Mai încearcă peste 6 minute.')
    expect(limitat.genereaza).not.toHaveBeenCalled()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    const stricat = deps({ limita: {} })
    expect((await stricat.handler(cerere())).status).toBe(503)
    expect(stricat.genereaza).not.toHaveBeenCalled()
  })

  it.each([
    [{ ok: false, motiv: 'timp', model: 'm' }, 504, 'AI_INDISPONIBIL'],
    [{ ok: false, motiv: 'raspuns_invalid', model: 'm' }, 422, 'NU_SE_CITESTE'],
    [{ ok: false, motiv: 'eroare', model: 'm' }, 502, 'AI_INDISPONIBIL'],
    [{ ok: true, date: { ...factura, fel: 'necitibil' }, model: 'm' }, 422, 'NU_SE_CITESTE'],
    [{ ok: true, date: { ...factura, fel: 'alt_document', randuri: [] }, model: 'm' }, 422, 'NU_E_FACTURA'],
  ])('eroarea modelului ajunge cu mesajul ei (%#)', async (genereaza, status, code) => {
    const { handler } = deps({ genereaza })
    const raspuns = await handler(cerere())
    expect(raspuns.status).toBe(status)
    expect((await corp(raspuns)).error?.code).toBe(code)
  })
})
