// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { genereazaStructurat, MODEL_STRUCTURAT_IMPLICIT, modelStructurat, schemaPentruModel } from '../gemini-structurat'

const schema = z.object({
  nume: z.string().nullable(),
  randuri: z.array(z.object({ cantitate: z.number().nullable(), fel: z.enum(['a', 'b']).nullable() })),
})

const raspunsGoogle = (text: string) =>
  new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }], role: 'model' }, finishReason: 'STOP' }],
      usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 7, totalTokenCount: 18 },
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )

const eroareGoogle = (message: string) =>
  new Response(JSON.stringify({ error: { code: 400, message, status: 'INVALID_ARGUMENT' } }), {
    status: 400,
    headers: { 'content-type': 'application/json' },
  })

const cerere = (fetchFals: typeof fetch) => ({
  schema,
  system: 'instrucțiuni',
  mesaje: [{ role: 'user' as const, content: 'text' }],
  maxTokens: 500,
  timeoutMs: 5_000,
  eticheta: 'test',
  fetch: fetchFals,
})

const corpul = (fetchFals: ReturnType<typeof vi.fn>, apel = 0) => JSON.parse(String(fetchFals.mock.calls[apel][1].body))

beforeEach(() => {
  vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', 'cheie-de-test')
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('modelul structurat', () => {
  it('are implicitul lui și nu ascultă de AI_GEMINI_MODEL', () => {
    vi.stubEnv('AI_GEMINI_MODEL', 'gemini-2.5-flash')
    vi.stubEnv('AI_GEMINI_STRUCTURAT_MODEL', '')
    expect(modelStructurat()).toBe(MODEL_STRUCTURAT_IMPLICIT)
    vi.stubEnv('AI_GEMINI_STRUCTURAT_MODEL', 'gemini-3.8-flash')
    expect(modelStructurat()).toBe('gemini-3.8-flash')
  })
})

describe('schema trimisă modelului', () => {
  it('nu e goală, iar valorile posibil nule ajung `nullable`', async () => {
    const fetchFals = vi.fn(async () => raspunsGoogle('{"nume":null,"randuri":[{"cantitate":2,"fel":null}]}'))
    const rezultat = await genereazaStructurat(cerere(fetchFals as unknown as typeof fetch))

    expect(rezultat).toMatchObject({ ok: true, date: { nume: null, randuri: [{ cantitate: 2, fel: null }] }, tokeni: { intrare: 11, iesire: 7, total: 18 } })
    expect(String((fetchFals.mock.calls[0] as unknown[])[0])).toContain(MODEL_STRUCTURAT_IMPLICIT)
    const trimis = corpul(fetchFals).generationConfig
    expect(Object.keys(trimis.responseSchema.properties)).toEqual(['nume', 'randuri'])
    expect(trimis.responseSchema.properties.nume).toEqual({ type: 'string', nullable: true })
    expect(trimis.responseSchema.properties.randuri.items.properties.fel).toEqual({ type: 'string', enum: ['a', 'b'], nullable: true })
    expect(trimis.maxOutputTokens).toBe(500)
    expect(trimis.thinkingConfig).toEqual({ thinkingBudget: 0 })
  })

  it('verifică răspunsul cu Zod 4', () => {
    const verifica = schemaPentruModel(schema).validate!
    expect(verifica({ nume: 'x', randuri: [] })).toMatchObject({ success: true })
    expect(verifica({ nume: 1, randuri: [] })).toMatchObject({ success: false })
  })
})

describe('erorile', () => {
  it('reia fără „fără gândire” când modelul o refuză', async () => {
    const fetchFals = vi
      .fn()
      .mockResolvedValueOnce(eroareGoogle('Thinking budget 0 is invalid for this model.'))
      .mockResolvedValueOnce(raspunsGoogle('{"nume":"a","randuri":[]}'))
    const rezultat = await genereazaStructurat(cerere(fetchFals as unknown as typeof fetch))
    expect(rezultat.ok).toBe(true)
    expect(corpul(fetchFals, 1).generationConfig.thinkingConfig).toBeUndefined()
  })

  it('un răspuns care nu respectă schema nu trece și nu se reia', async () => {
    const fetchFals = vi.fn(async () => raspunsGoogle('{"nume":5}'))
    expect(await genereazaStructurat(cerere(fetchFals as unknown as typeof fetch))).toMatchObject({ ok: false, motiv: 'raspuns_invalid' })
    expect(fetchFals).toHaveBeenCalledTimes(1)
  })

  it('timpul depășit', async () => {
    const fetchFals = vi.fn(
      (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('oprit', 'AbortError')))
        }),
    )
    expect(await genereazaStructurat({ ...cerere(fetchFals as unknown as typeof fetch), timeoutMs: 30 })).toMatchObject({ ok: false, motiv: 'timp' })
  })

  it('fără cheie nu pleacă nimic', async () => {
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', '')
    const fetchFals = vi.fn()
    expect(await genereazaStructurat(cerere(fetchFals as unknown as typeof fetch))).toMatchObject({ ok: false, motiv: 'fara_cheie' })
    expect(fetchFals).not.toHaveBeenCalled()
  })
})
