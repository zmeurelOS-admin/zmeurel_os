/**
 * `POST /api/propuneri` (promptul 45, §2.2): o frază → lista înregistrărilor din ea. Nu scrie nimic în bază (în
 * afara contorului de limită).
 *
 * La model pleacă doar fraza și ziua de azi: nicio parcelă, niciun client, niciun preț din bază. Potrivirea se face pe
 * telefon, iar dreptul pe fiecare modul se verifică acolo și, la salvare, de baza de date.
 */
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { fermaArePermisAI, raspunsAiNepermis } from '@/lib/ai/ferme-permise'
import { genereazaStructurat } from '@/lib/ai/structurat'
import { checkPersistentAiLimit } from '@/lib/ai/paste-to-x-handler-factory'
import { apiError, validateSameOriginMutation } from '@/lib/api/route-security'
import { ziuaRo } from '@/lib/tratamente/zile'
import { resolveFarmActor, type FarmActor } from '@/lib/farm-members/actor-auth'
import { sanitizeForLog, toSafeErrorContext } from '@/lib/logging/redaction'
import { instructiuniPropuneri, MAX_FRAZA, MAX_PROPUNERI, propuneriSchema, type Propunere } from '@/lib/propuneri/schema'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const MAX_TOKENI_PROPUNERI = 2000
export const TIMP_MAXIM_PROPUNERI_MS = 25_000

const corpSchema = z.object({ fraza: z.string().trim().min(3).max(MAX_FRAZA) })

export interface PropuneriDeps {
  createClient: typeof createClient
  resolveActor: (user: { id: string; email?: string | null }) => Promise<FarmActor | null>
  genereaza: typeof genereazaStructurat
  azi: () => string
}

const DEPS: PropuneriDeps = {
  createClient,
  resolveActor: (user) => resolveFarmActor(getSupabaseAdmin(), user),
  genereaza: genereazaStructurat,
  azi: () => ziuaRo(new Date())!,
}

export function createPropuneriHandler(depsOverride: Partial<PropuneriDeps> = {}) {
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

      const corp = corpSchema.safeParse(await request.json().catch(() => null))
      if (!corp.success) return apiError(400, 'FRAZA', `Scrie ce vrei să notezi, în cel mult ${MAX_FRAZA} de caractere.`)

      const actor = await deps.resolveActor(user)
      if (!actor) return apiError(403, 'FORBIDDEN', 'Nu ai acces la nicio fermă.')
      if (!fermaArePermisAI(actor.tenantId)) return raspunsAiNepermis()

      const limita = await checkPersistentAiLimit(supabase, { userId: user.id, tenantId: actor.tenantId, feature: 'propuneri' })
      if (limita.status === 'unavailable') return apiError(503, 'AI_LIMITA_INDISPONIBILA', 'Nu am putut citi acum.')
      if (limita.status === 'limited') {
        const minute = Math.max(1, Math.ceil(limita.retryAfterSeconds / 60))
        return NextResponse.json(
          { ok: false, error: { code: 'AI_LIMITA', message: `Ai trimis multe fraze. Mai încearcă peste ${minute === 1 ? 'un minut' : `${minute} minute`}.` } },
          { status: 429, headers: { 'Retry-After': String(limita.retryAfterSeconds) } },
        )
      }

      const rezultat = await deps.genereaza<{ propuneri: Propunere[] }>({
        schema: propuneriSchema,
        system: instructiuniPropuneri(deps.azi()),
        mesaje: [{ role: 'user', content: corp.data.fraza }],
        maxTokens: MAX_TOKENI_PROPUNERI,
        timeoutMs: TIMP_MAXIM_PROPUNERI_MS,
        eticheta: 'propuneri',
      })

      if (!rezultat.ok) {
        if (rezultat.motiv === 'raspuns_invalid') return apiError(422, 'NU_AM_INTELES', 'Nu am înțeles. Scrie mai simplu, pe rând.')
        return apiError(rezultat.motiv === 'timp' ? 504 : 502, 'AI_INDISPONIBIL', 'Nu am putut citi acum.')
      }

      const propuneri = rezultat.date.propuneri.slice(0, MAX_PROPUNERI)
      if (propuneri.length === 0) return apiError(422, 'NU_AM_INTELES', 'Nu am găsit nimic de notat în frază.')

      return NextResponse.json({ ok: true, propuneri, taiate: rezultat.date.propuneri.length > MAX_PROPUNERI })
    } catch (error) {
      console.error('[propuneri]', sanitizeForLog({ error: toSafeErrorContext(error) }))
      return apiError(500, 'PROPUNERI_ESEC', 'Nu am putut citi acum.')
    }
  }
}
