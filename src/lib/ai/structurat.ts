/**
 * Apelul comun la Claude cu ieșire structurată (promptul 45): factura din poză și fraza cu mai multe înregistrări.
 *
 * Același drum ca „Din mesaj”: `fetch` la API-ul Anthropic, cu `ANTHROPIC_API_KEY`, fără pachet în plus. Modelul e al
 * lui (`AI_STRUCTURAT_MODEL`), nu al chatului (`AI_GEMINI_MODEL`).
 *
 * Schema Zod se trimite ca JSON Schema (`output_config.format`), iar răspunsul se verifică tot cu Zod. Fără
 * `temperature`: Claude Haiku 5.5 refuză valorile nestandard.
 *
 * Nu scrie în bază și nu pune în jurnale nimic din ce s-a trimis sau s-a primit: doar modelul, tokenii și durata.
 */
import { z } from 'zod'

import { sanitizeForLog, toSafeErrorContext } from '@/lib/logging/redaction'

export const MODEL_STRUCTURAT_IMPLICIT = 'claude-haiku-5-5'

const ADRESA = 'https://api.anthropic.com/v1/messages'
const PAUZA_REINCERCARE_MS = 500

export function modelStructurat(): string {
  return process.env.AI_STRUCTURAT_MODEL?.trim() || MODEL_STRUCTURAT_IMPLICIT
}

/**
 * Zod scrie un câmp „sau null” fie `anyOf`, fie `type: [tip, 'null']` (din 4.6). La model pleacă mereu forma cu `anyOf`,
 * cea cu care a fost probat.
 */
function cuAnyOf(nod: unknown): unknown {
  if (Array.isArray(nod)) return nod.map(cuAnyOf)
  if (nod === null || typeof nod !== 'object') return nod

  const { type, ...rest } = Object.fromEntries(Object.entries(nod).map(([cheie, valoare]) => [cheie, cuAnyOf(valoare)]))
  if (Array.isArray(type) && type.length === 2 && type[1] === 'null') {
    return { anyOf: [{ type: type[0], ...rest }, { type: 'null' }] }
  }
  return type === undefined ? rest : { type, ...rest }
}

/** Schema așa cum pleacă la model. */
export function schemaPentruModel(schema: z.ZodType): Record<string, unknown> {
  const json = { ...(cuAnyOf(z.toJSONSchema(schema)) as Record<string, unknown>) }
  delete json.$schema
  return json
}

export type ParteMesaj = { type: 'text'; text: string } | { type: 'image'; image: Uint8Array; mimeType: string }

export interface MesajStructurat {
  role: 'user'
  content: string | ParteMesaj[]
}

export interface TokeniFolositi {
  intrare: number | null
  /** Cuprinde și „gândirea”, dacă modelul a gândit. */
  iesire: number | null
  total: number | null
}

export type MotivEsec = 'fara_cheie' | 'timp' | 'raspuns_invalid' | 'eroare'

export type RezultatStructurat<T> =
  | { ok: true; date: T; model: string; tokeni: TokeniFolositi }
  | { ok: false; motiv: MotivEsec; model: string }

export interface CerereStructurata<T> {
  schema: z.ZodType<T>
  system: string
  mesaje: MesajStructurat[]
  maxTokens: number
  timeoutMs: number
  /** Numele din jurnal: `factura_poza`, `propuneri`. */
  eticheta: string
  /** Doar pentru teste: rețeaua. */
  fetch?: typeof fetch
}

interface RaspunsAnthropic {
  content?: Array<{ type?: string; text?: string }>
  stop_reason?: string
  usage?: { input_tokens?: number; output_tokens?: number }
}

class EroareApi extends Error {
  constructor(
    readonly status: number,
    mesaj: string,
  ) {
    super(mesaj)
    this.name = 'EroareApi'
  }
}

const numar = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)

function continutPentruModel(content: MesajStructurat['content']) {
  if (typeof content === 'string') return content
  return content.map((parte) =>
    parte.type === 'text'
      ? { type: 'text', text: parte.text }
      : { type: 'image', source: { type: 'base64', media_type: parte.mimeType, data: Buffer.from(parte.image).toString('base64') } },
  )
}

async function eroareDinRaspuns(response: Response): Promise<EroareApi> {
  const corp = (await response.json().catch(() => null)) as { error?: { type?: string; message?: string } } | null
  return new EroareApi(response.status, `HTTP ${response.status} ${corp?.error?.type ?? ''}: ${corp?.error?.message ?? ''}`)
}

/** Limită de cereri, server ocupat sau legătură căzută: merită încă o încercare. */
const merita = (error: unknown) => (error instanceof EroareApi ? error.status === 429 || error.status >= 500 : error instanceof TypeError)

function textulRaspunsului(raspuns: RaspunsAnthropic): string {
  return (raspuns.content ?? [])
    .filter((bloc) => bloc.type === 'text')
    .map((bloc) => bloc.text ?? '')
    .join('')
}

function citesteJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export async function genereazaStructurat<T>(cerere: CerereStructurata<T>): Promise<RezultatStructurat<T>> {
  const model = modelStructurat()
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    console.error('[ai-structurat]', { eticheta: cerere.eticheta, model, motiv: 'fara_cheie' })
    return { ok: false, motiv: 'fara_cheie', model }
  }

  const trimite = cerere.fetch ?? fetch
  const inceput = Date.now()
  const abortSignal = AbortSignal.timeout(cerere.timeoutMs)

  const apel = async (faraGandire: boolean): Promise<RaspunsAnthropic> => {
    const response = await trimite(ADRESA, {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      signal: abortSignal,
      body: JSON.stringify({
        model,
        max_tokens: cerere.maxTokens,
        system: cerere.system,
        messages: cerere.mesaje.map((mesaj) => ({ role: mesaj.role, content: continutPentruModel(mesaj.content) })),
        output_config: { format: { type: 'json_schema', schema: schemaPentruModel(cerere.schema) } },
        ...(faraGandire ? { thinking: { type: 'disabled' } } : {}),
      }),
    })
    if (!response.ok) throw await eroareDinRaspuns(response)
    return (await response.json()) as RaspunsAnthropic
  }

  const cuReincercare = async (faraGandire: boolean) => {
    try {
      return await apel(faraGandire)
    } catch (error) {
      if (abortSignal.aborted || !merita(error)) throw error
      await new Promise((gata) => setTimeout(gata, PAUZA_REINCERCARE_MS))
      return await apel(faraGandire)
    }
  }

  try {
    let raspuns: RaspunsAnthropic
    try {
      raspuns = await cuReincercare(true)
    } catch (error) {
      // Un model pus în `AI_STRUCTURAT_MODEL` poate refuza „fără gândire”: cererea se reia fără opțiune.
      if (!(error instanceof EroareApi && error.status === 400 && /thinking/i.test(error.message))) throw error
      raspuns = await cuReincercare(false)
    }

    const intrare = numar(raspuns.usage?.input_tokens)
    const iesire = numar(raspuns.usage?.output_tokens)
    const tokeni: TokeniFolositi = { intrare, iesire, total: intrare === null || iesire === null ? null : intrare + iesire }
    const jurnal = { eticheta: cerere.eticheta, model, ms: Date.now() - inceput, ...tokeni }

    const taiat = raspuns.stop_reason === 'max_tokens' || raspuns.stop_reason === 'refusal'
    const rezultat = taiat ? null : cerere.schema.safeParse(citesteJson(textulRaspunsului(raspuns)))
    if (!rezultat?.success) {
      console.error('[ai-structurat]', { ...jurnal, motiv: 'raspuns_invalid', oprire: raspuns.stop_reason ?? null })
      return { ok: false, motiv: 'raspuns_invalid', model }
    }

    console.info('[ai-structurat]', jurnal)
    return { ok: true, date: rezultat.data, model, tokeni }
  } catch (error) {
    const motiv: MotivEsec = abortSignal.aborted ? 'timp' : 'eroare'
    console.error('[ai-structurat]', sanitizeForLog({ eticheta: cerere.eticheta, model, motiv, error: toSafeErrorContext(error) }))
    return { ok: false, motiv, model }
  }
}
