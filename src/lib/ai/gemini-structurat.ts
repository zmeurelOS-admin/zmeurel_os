/**
 * Apelul comun la Gemini cu ieșire structurată (promptul 45): factura din poză și fraza cu mai multe înregistrări.
 *
 * Modelul e al lui (`AI_GEMINI_STRUCTURAT_MODEL`), nu al chatului (`AI_GEMINI_MODEL`).
 *
 * Schema: `ai` 4 înțelege doar Zod 3, iar proiectul are Zod 4, care ar ajunge la model ca o schemă goală. De aceea
 * schema se transformă aici în JSON Schema (`z.toJSONSchema`), iar răspunsul se verifică tot cu Zod 4.
 *
 * Nu scrie în bază și nu pune în jurnale nimic din ce s-a trimis sau s-a primit: doar modelul, tokenii și durata.
 */
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { generateObject, jsonSchema, type CoreMessage } from 'ai'
import { z } from 'zod'

import { sanitizeForLog, toSafeErrorContext } from '@/lib/logging/redaction'

export const MODEL_STRUCTURAT_IMPLICIT = 'gemini-3.5-flash-lite'

export function modelStructurat(): string {
  return process.env.AI_GEMINI_STRUCTURAT_MODEL?.trim() || MODEL_STRUCTURAT_IMPLICIT
}

export function schemaPentruModel<T>(schema: z.ZodType<T>) {
  return jsonSchema<T>(z.toJSONSchema(schema, { target: 'draft-7' }) as Parameters<typeof jsonSchema>[0], {
    validate: (value) => {
      const rezultat = schema.safeParse(value)
      return rezultat.success ? { success: true, value: rezultat.data } : { success: false, error: rezultat.error }
    },
  })
}

export interface TokeniFolositi {
  intrare: number | null
  iesire: number | null
  /** Cuprinde și „gândirea”, dacă modelul a gândit. */
  total: number | null
}

export type MotivEsec = 'fara_cheie' | 'timp' | 'raspuns_invalid' | 'eroare'

export type RezultatStructurat<T> =
  | { ok: true; date: T; model: string; tokeni: TokeniFolositi }
  | { ok: false; motiv: MotivEsec; model: string }

export interface CerereStructurata<T> {
  schema: z.ZodType<T>
  system: string
  mesaje: CoreMessage[]
  maxTokens: number
  timeoutMs: number
  /** Numele din jurnal: `factura_poza`, `propuneri`. */
  eticheta: string
  /** Doar pentru teste: rețeaua. */
  fetch?: typeof fetch
}

const numar = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)

function esteTimpExpirat(error: unknown): boolean {
  const nume = error instanceof Error ? error.name : ''
  const cauza = error instanceof Error && error.cause instanceof Error ? error.cause.name : ''
  return [nume, cauza].some((value) => value === 'AbortError' || value === 'TimeoutError')
}

function esteRaspunsInvalid(error: unknown): boolean {
  const nume = error instanceof Error ? error.name : ''
  return /NoObjectGenerated|TypeValidation|JSONParse/.test(nume)
}

/** Modelul a refuzat opțiunea „fără gândire”: cererea se reia fără ea. */
function refuzaOptiunea(error: unknown): boolean {
  return !esteRaspunsInvalid(error) && /thinking|budget/i.test(error instanceof Error ? error.message : String(error))
}

export async function genereazaStructurat<T>(cerere: CerereStructurata<T>): Promise<RezultatStructurat<T>> {
  const model = modelStructurat()
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY
  if (!apiKey) {
    console.error('[ai-structurat]', { eticheta: cerere.eticheta, model, motiv: 'fara_cheie' })
    return { ok: false, motiv: 'fara_cheie', model }
  }

  const google = createGoogleGenerativeAI({ apiKey, ...(cerere.fetch ? { fetch: cerere.fetch } : {}) })
  const inceput = Date.now()
  const abortSignal = AbortSignal.timeout(cerere.timeoutMs)
  const apel = (faraGandire: boolean) =>
    generateObject({
      model: google(model),
      schema: schemaPentruModel(cerere.schema),
      system: cerere.system,
      messages: cerere.mesaje,
      mode: 'json',
      temperature: 0,
      maxTokens: cerere.maxTokens,
      maxRetries: 1,
      abortSignal,
      ...(faraGandire ? { providerOptions: { google: { thinkingConfig: { thinkingBudget: 0 } } } } : {}),
    })

  try {
    let rezultat: Awaited<ReturnType<typeof apel>>
    try {
      rezultat = await apel(true)
    } catch (error) {
      if (!refuzaOptiunea(error)) throw error
      rezultat = await apel(false)
    }

    const corp = (rezultat.response as { body?: { usageMetadata?: { totalTokenCount?: unknown } } } | undefined)?.body
    const tokeni: TokeniFolositi = {
      intrare: numar(rezultat.usage?.promptTokens),
      iesire: numar(rezultat.usage?.completionTokens),
      total: numar(corp?.usageMetadata?.totalTokenCount),
    }
    console.info('[ai-structurat]', { eticheta: cerere.eticheta, model, ms: Date.now() - inceput, ...tokeni })
    return { ok: true, date: rezultat.object as T, model, tokeni }
  } catch (error) {
    const motiv: MotivEsec = esteTimpExpirat(error) || abortSignal.aborted ? 'timp' : esteRaspunsInvalid(error) ? 'raspuns_invalid' : 'eroare'
    console.error('[ai-structurat]', sanitizeForLog({ eticheta: cerere.eticheta, model, motiv, error: toSafeErrorContext(error) }))
    return { ok: false, motiv, model }
  }
}
