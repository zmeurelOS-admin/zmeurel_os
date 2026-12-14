// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { facturaCititaSchema } from '@/lib/factura/schema'
import { propuneriSchema } from '@/lib/propuneri/schema'

import { genereazaStructurat, MODEL_STRUCTURAT_IMPLICIT, modelStructurat, schemaPentruModel } from '../structurat'

const schema = z.object({
  nume: z.string().nullable(),
  randuri: z.array(z.object({ cantitate: z.number().nullable(), fel: z.enum(['a', 'b']).nullable() })),
})

const raspunsClaude = (text: string, peste: Record<string, unknown> = {}) =>
  new Response(
    JSON.stringify({ content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 11, output_tokens: 7 }, ...peste }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )

const eroareClaude = (status: number, message: string) =>
  new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message } }), {
    status,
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
const caFetch = (fetchFals: unknown) => fetchFals as typeof fetch

/** Toate obiectele din schemă, oricât de adânc. */
function obiecte(nod: unknown): Array<{ properties: Record<string, unknown>; required?: string[]; additionalProperties?: unknown }> {
  if (!nod || typeof nod !== 'object') return []
  const aici = (nod as { type?: unknown }).type === 'object' ? [nod as { properties: Record<string, unknown> }] : []
  return [...aici, ...Object.values(nod).flatMap(obiecte)]
}

beforeEach(() => {
  vi.stubEnv('ANTHROPIC_API_KEY', 'cheie-de-test')
  vi.stubEnv('AI_STRUCTURAT_MODEL', '')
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
    expect(modelStructurat()).toBe('claude-haiku-5-5')
    expect(MODEL_STRUCTURAT_IMPLICIT).toBe('claude-haiku-5-5')
    vi.stubEnv('AI_STRUCTURAT_MODEL', 'claude-sonnet-5-5')
    expect(modelStructurat()).toBe('claude-sonnet-5-5')
  })
})

describe('schema trimisă modelului', () => {
  it('nu e goală, iar valorile posibil nule rămân posibil nule', async () => {
    const fetchFals = vi.fn(async () => raspunsClaude('{"nume":null,"randuri":[{"cantitate":2,"fel":null}]}'))
    const rezultat = await genereazaStructurat(cerere(caFetch(fetchFals)))

    expect(rezultat).toMatchObject({ ok: true, date: { nume: null, randuri: [{ cantitate: 2, fel: null }] }, tokeni: { intrare: 11, iesire: 7, total: 18 } })
    const [adresa, init] = fetchFals.mock.calls[0] as unknown as [string, { headers: Record<string, string> }]
    expect(adresa).toBe('https://api.anthropic.com/v1/messages')
    expect(init.headers['x-api-key']).toBe('cheie-de-test')

    const trimis = corpul(fetchFals)
    expect(trimis.model).toBe('claude-haiku-5-5')
    expect(trimis.max_tokens).toBe(500)
    expect(trimis.thinking).toEqual({ type: 'disabled' })
    expect(trimis).not.toHaveProperty('temperature')
    expect(trimis.output_config.format.type).toBe('json_schema')
    const trimisa = trimis.output_config.format.schema
    expect(trimisa).not.toHaveProperty('$schema')
    expect(Object.keys(trimisa.properties)).toEqual(['nume', 'randuri'])
    expect(trimisa.required).toEqual(['nume', 'randuri'])
    expect(trimisa.properties.nume).toEqual({ anyOf: [{ type: 'string' }, { type: 'null' }] })
    expect(trimisa.properties.randuri.items.properties.fel).toEqual({ anyOf: [{ type: 'string', enum: ['a', 'b'] }, { type: 'null' }] })
  })

  it.each([
    ['factura', facturaCititaSchema, 'randuri', 9],
    ['fraza', propuneriSchema, 'propuneri', 1],
  ])('schema reală (%s) pleacă întreagă, cu obiectele închise', (_nume, schemaReala, lista, campuri) => {
    const trimisa = schemaPentruModel(schemaReala) as { properties: Record<string, { items: { properties: Record<string, unknown> } }> }
    expect(Object.keys(trimisa.properties)).toHaveLength(campuri)
    expect(Object.keys(trimisa.properties[lista].items.properties).length).toBeGreaterThanOrEqual(8)
    for (const obiect of obiecte(trimisa)) {
      expect(obiect.additionalProperties).toBe(false)
      expect(obiect.required).toEqual(Object.keys(obiect.properties))
    }
  })

  it('poza pleacă în base64', async () => {
    const fetchFals = vi.fn(async () => raspunsClaude('{"nume":null,"randuri":[]}'))
    await genereazaStructurat({
      ...cerere(caFetch(fetchFals)),
      mesaje: [{ role: 'user', content: [{ type: 'image', image: new Uint8Array([1, 2, 3]), mimeType: 'image/jpeg' }, { type: 'text', text: 'citește' }] }],
    })
    expect(corpul(fetchFals).messages[0].content).toEqual([
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AQID' } },
      { type: 'text', text: 'citește' },
    ])
  })
})

describe('erorile', () => {
  it('reia fără „fără gândire” când modelul o refuză', async () => {
    const fetchFals = vi
      .fn()
      .mockResolvedValueOnce(eroareClaude(400, 'thinking.type.disabled is not supported for this model.'))
      .mockResolvedValueOnce(raspunsClaude('{"nume":"a","randuri":[]}'))
    expect((await genereazaStructurat(cerere(caFetch(fetchFals)))).ok).toBe(true)
    expect(corpul(fetchFals, 1).thinking).toBeUndefined()
  })

  it('serverul ocupat se mai încearcă o dată; o cerere greșită, nu', async () => {
    const ocupat = vi.fn().mockResolvedValueOnce(eroareClaude(529, 'Overloaded')).mockResolvedValueOnce(raspunsClaude('{"nume":"a","randuri":[]}'))
    expect((await genereazaStructurat(cerere(caFetch(ocupat)))).ok).toBe(true)
    expect(ocupat).toHaveBeenCalledTimes(2)

    const gresit = vi.fn(async () => eroareClaude(404, 'model: claude-x'))
    expect(await genereazaStructurat(cerere(caFetch(gresit)))).toMatchObject({ ok: false, motiv: 'eroare' })
    expect(gresit).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['nu respectă schema', raspunsClaude('{"nume":5}')],
    ['nu e JSON', raspunsClaude('Nu pot citi poza.')],
    ['e tăiat la limită', raspunsClaude('{"nume":null,"randuri":[]}', { stop_reason: 'max_tokens' })],
    ['e un refuz', raspunsClaude('', { content: [], stop_reason: 'refusal' })],
  ])('un răspuns care %s nu trece și nu se reia', async (_caz, raspuns) => {
    const fetchFals = vi.fn(async () => raspuns)
    expect(await genereazaStructurat(cerere(caFetch(fetchFals)))).toMatchObject({ ok: false, motiv: 'raspuns_invalid' })
    expect(fetchFals).toHaveBeenCalledTimes(1)
  })

  it('timpul depășit', async () => {
    const fetchFals = vi.fn(
      (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('oprit', 'AbortError')))
        }),
    )
    expect(await genereazaStructurat({ ...cerere(caFetch(fetchFals)), timeoutMs: 30 })).toMatchObject({ ok: false, motiv: 'timp' })
  })

  it('fără cheie nu pleacă nimic', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '')
    const fetchFals = vi.fn()
    expect(await genereazaStructurat(cerere(caFetch(fetchFals)))).toMatchObject({ ok: false, motiv: 'fara_cheie' })
    expect(fetchFals).not.toHaveBeenCalled()
  })
})
