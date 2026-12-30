import { NextResponse } from 'next/server'

import { validateSameOriginMutation } from '@/lib/api/route-security'
import { esteProductie } from '@/lib/brand'
import { esteRobot } from '@/lib/masurare/evenimente'
import { amprenta, curataMesaj, curataPagina, curataStack, esteZgomot, numeBrowser } from '@/lib/monitoring/curata-eroare'
import { captureApiError } from '@/lib/monitoring/report-error'
import { createServiceRoleClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

const LUNGIME_CERERE = 8000
const SURSE = new Set(['ecran', 'fereastra', 'promisiune'])

const gata = () => new NextResponse(null, { status: 204 })
const respins = () => new NextResponse(null, { status: 400 })

/** Cine era în aplicație, din cookie-ul sesiunii. Fără sesiune sau la orice problemă, eroarea rămâne anonimă. */
async function cine(admin: ReturnType<typeof createServiceRoleClient>): Promise<{ user: string | null; ferma: string | null }> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { user: null, ferma: null }
    const { data } = await admin.from('profiles').select('tenant_id').eq('id', user.id).maybeSingle()
    return { user: user.id, ferma: data?.tenant_id ?? null }
  } catch {
    return { user: null, ferma: null }
  }
}

/**
 * Erorile din browser (promptul 50). Curățate încă o dată aici; limitele (o dată pe sesiune și pagină, 10 pe sesiune,
 * 300 pe oră) sunt în funcția SQL. Scrie doar producția (`MASURARE_LOCAL=1` pentru testul local).
 */
export async function POST(request: Request) {
  const invalid = validateSameOriginMutation(request)
  if (invalid) return invalid

  if (!esteProductie() && process.env.MASURARE_LOCAL !== '1') return gata()
  const userAgent = request.headers.get('user-agent')
  if (esteRobot(userAgent)) return gata()

  const text = await request.text().catch(() => '')
  if (!text || text.length > LUNGIME_CERERE) return respins()
  let body: Record<string, unknown>
  try {
    body = JSON.parse(text) ?? {}
  } catch {
    return respins()
  }
  const sir = (cheie: string) => (typeof body[cheie] === 'string' ? (body[cheie] as string) : '')
  const sesiune = sir('sesiune')
  if (!/^[a-z0-9-]{8,64}$/.test(sesiune) || !SURSE.has(sir('sursa'))) return respins()
  if (esteZgomot(sir('mesaj'), sir('stack'))) return gata()
  const mesaj = curataMesaj(sir('mesaj'))
  const stack = curataStack(sir('stack'))

  try {
    const admin = createServiceRoleClient()
    const { user, ferma } = await cine(admin)
    const { error } = await admin.rpc('noteaza_eroare_client', {
      p_eroare: {
        sesiune,
        amprenta: amprenta(mesaj, stack),
        sursa: sir('sursa'),
        mesaj,
        stack,
        pagina: curataPagina(sir('pagina')),
        build: sir('build').replace(/[^\w.-]/g, '').slice(0, 40),
        browser: numeBrowser(userAgent ?? ''),
      },
      ...(user ? { p_user: user } : {}),
      ...(ferma ? { p_tenant: ferma } : {}),
    })
    if (error && error.code !== 'PGRST202' && error.code !== '42883') {
      captureApiError(error, { route: '/api/erori-client' })
    }
  } catch (error) {
    captureApiError(error, { route: '/api/erori-client' })
  }
  return gata()
}
