/**
 * `POST /api/factura-din-poza` (promptul 45, §1.2): poza unei facturi → datele din ea. Nu scrie nimic în bază (în
 * afara contorului de limită).
 *
 * La model pleacă doar poza și instrucțiunile. Operatorul (cu „Scrie” pe Tratamente) primește răspunsul fără bani.
 */
import { NextResponse } from 'next/server'

import { fermaArePermisAI, raspunsAiNepermis } from '@/lib/ai/ferme-permise'
import { genereazaStructurat } from '@/lib/ai/structurat'
import { checkPersistentAiLimit } from '@/lib/ai/paste-to-x-handler-factory'
import { apiError, validateSameOriginMutation } from '@/lib/api/route-security'
import { facturaCititaSchema, INSTRUCTIUNI_FACTURA, MAX_RANDURI_FACTURA, type FacturaCitita } from '@/lib/factura/schema'
import { actorCanWrite, resolveFarmActor, type FarmActor } from '@/lib/farm-members/actor-auth'
import { sanitizeForLog, toSafeErrorContext } from '@/lib/logging/redaction'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const MAX_OCTETI_POZA = 2 * 1024 * 1024
export const MAX_TOKENI_FACTURA = 6000
export const TIMP_MAXIM_FACTURA_MS = 30_000
export const TIPURI_POZA = ['image/jpeg', 'image/png', 'image/webp'] as const

export interface FacturaDeps {
  createClient: typeof createClient
  resolveActor: (user: { id: string; email?: string | null }) => Promise<FarmActor | null>
  genereaza: typeof genereazaStructurat
}

const DEPS: FacturaDeps = {
  createClient,
  resolveActor: (user) => resolveFarmActor(getSupabaseAdmin(), user),
  genereaza: genereazaStructurat,
}

/** Operatorul nu vede bani: nici pe rânduri, nici totaluri. */
export function faraBani(factura: FacturaCitita): FacturaCitita {
  return {
    ...factura,
    total: null,
    total_tva: null,
    total_fara_tva: null,
    randuri: factura.randuri.map((rand) => ({ ...rand, pret_unitar: null, valoare_fara_tva: null, valoare_tva: null, valoare_cu_tva: null })),
  }
}

export function createFacturaHandler(depsOverride: Partial<FacturaDeps> = {}) {
  const deps = { ...DEPS, ...depsOverride }

  return async function POST(request: Request): Promise<NextResponse> {
    try {
      const origine = validateSameOriginMutation(request)
      if (origine) return origine

      const supabase = await deps.createClient()
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()
      if (authError || !user?.id) return apiError(401, 'UNAUTHORIZED', 'Trebuie să fii autentificat.')

      const actor = await deps.resolveActor(user)
      if (actor && !fermaArePermisAI(actor.tenantId)) return raspunsAiNepermis()
      if (!actor || !actorCanWrite(actor, 'tratamente')) return apiError(403, 'FORBIDDEN', 'Nu ai drept de scriere pe tratamente.')

      const form = await request.formData().catch(() => null)
      const poza = form?.get('poza')
      if (!(poza instanceof Blob) || poza.size === 0) return apiError(400, 'POZA_LIPSA', 'Alege o poză.')
      if (!(TIPURI_POZA as readonly string[]).includes(poza.type)) return apiError(415, 'POZA_TIP', 'Poza trebuie să fie JPG, PNG sau WebP.')
      if (poza.size > MAX_OCTETI_POZA) return apiError(413, 'POZA_MARE', 'Poza e prea mare.')

      const limita = await checkPersistentAiLimit(supabase, { userId: user.id, tenantId: actor.tenantId, feature: 'factura_poza' })
      if (limita.status === 'unavailable') return apiError(503, 'AI_LIMITA_INDISPONIBILA', 'Nu am putut citi acum.')
      if (limita.status === 'limited') {
        const minute = Math.max(1, Math.ceil(limita.retryAfterSeconds / 60))
        return NextResponse.json(
          { ok: false, error: { code: 'AI_LIMITA', message: `Ai citit multe poze. Mai încearcă peste ${minute === 1 ? 'un minut' : `${minute} minute`}.` } },
          { status: 429, headers: { 'Retry-After': String(limita.retryAfterSeconds) } },
        )
      }

      const octeti = new Uint8Array(await poza.arrayBuffer())
      const rezultat = await deps.genereaza<FacturaCitita>({
        schema: facturaCititaSchema,
        system: INSTRUCTIUNI_FACTURA,
        mesaje: [
          {
            role: 'user',
            content: [
              { type: 'image', image: octeti, mimeType: poza.type },
              { type: 'text', text: 'Citește documentul din poză.' },
            ],
          },
        ],
        maxTokens: MAX_TOKENI_FACTURA,
        timeoutMs: TIMP_MAXIM_FACTURA_MS,
        eticheta: 'factura_poza',
      })

      if (!rezultat.ok) {
        if (rezultat.motiv === 'raspuns_invalid') return apiError(422, 'NU_SE_CITESTE', 'Nu se vede bine. Fă poza mai de aproape, cu lumină.')
        return apiError(rezultat.motiv === 'timp' ? 504 : 502, 'AI_INDISPONIBIL', 'Nu am putut citi acum.')
      }

      const factura = { ...rezultat.date, randuri: rezultat.date.randuri.slice(0, MAX_RANDURI_FACTURA) }
      if (factura.fel === 'necitibil') return apiError(422, 'NU_SE_CITESTE', 'Nu se vede bine. Fă poza mai de aproape, cu lumină.')
      if (factura.randuri.length === 0 && (factura.fel === 'alt_document' || factura.total === null)) {
        return apiError(422, 'NU_E_FACTURA', 'Nu pare o factură sau un bon.')
      }

      return NextResponse.json({ ok: true, factura: actor.isOwner ? factura : faraBani(factura) })
    } catch (error) {
      console.error('[factura-din-poza]', sanitizeForLog({ error: toSafeErrorContext(error) }))
      return apiError(500, 'FACTURA_ESEC', 'Nu am putut citi acum.')
    }
  }
}
