import { NextResponse } from 'next/server'

import { validateSameOriginMutation } from '@/lib/api/route-security'
import { esteProductie } from '@/lib/brand'
import { esteEvenimentVizitator, estePaginaExclusa, esteRobot } from '@/lib/masurare/evenimente'
import { LUNGIME_ADRESA, referrerDeBaza, utmDin } from '@/lib/masurare/sursa'
import { captureApiError } from '@/lib/monitoring/report-error'
import { createServiceRoleClient } from '@/lib/supabase/admin'
import { esteHostExtrasezon } from '@/app/comanda/magazin'

export const runtime = 'nodejs'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const LUNGIME_CERERE = 4000

const gata = () => new NextResponse(null, { status: 204 })
const respins = () => new NextResponse(null, { status: 400 })

/**
 * Evenimentele vizitatorilor fără cont (promptul 50). Scrie doar producția (local și preview-urile folosesc aceeași
 * bază și ar umple pâlnia); `MASURARE_LOCAL=1` e pentru testul local. Răspunsul nu spune nimic despre bază.
 */
export async function POST(request: Request) {
  const invalid = validateSameOriginMutation(request)
  if (invalid) return invalid

  if (!esteProductie() && process.env.MASURARE_LOCAL !== '1') return gata()
  if (esteRobot(request.headers.get('user-agent')) || esteHostExtrasezon(request.headers.get('host'))) return gata()

  const text = await request.text().catch(() => '')
  if (!text || text.length > LUNGIME_CERERE) return respins()
  let body: { vizitator?: unknown; eveniment?: unknown; date?: Record<string, unknown> }
  try {
    body = JSON.parse(text)
  } catch {
    return respins()
  }
  const { vizitator, eveniment } = body ?? {}
  if (typeof vizitator !== 'string' || !UUID.test(vizitator) || !esteEvenimentVizitator(eveniment)) return respins()

  const date = body.date ?? {}
  const sir = (valoare: unknown) => (typeof valoare === 'string' ? valoare : '')
  const pagina = sir(date.pagina).split(/[?#]/)[0].slice(0, LUNGIME_ADRESA)
  if (estePaginaExclusa(pagina)) return gata()
  const utm = utmDin(
    new URLSearchParams(
      (['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const).map((cheie) => [cheie, sir(date[cheie])]),
    ),
  )

  try {
    const { error } = await createServiceRoleClient().rpc('noteaza_eveniment_vizitator', {
      p_vizitator: vizitator,
      p_eveniment: eveniment,
      p_date: { ...utm, pagina, referrer: referrerDeBaza(sir(date.referrer), request.headers.get('host') ?? '') },
    })
    // Fără migrare: funcția lipsește și nu e nimic de raportat.
    if (error && error.code !== 'PGRST202' && error.code !== '42883') {
      captureApiError(error, { route: '/api/masurare' })
    }
  } catch (error) {
    captureApiError(error, { route: '/api/masurare' })
  }
  return gata()
}
