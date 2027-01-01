'use client'

import { getSupabase } from '@/lib/supabase/client'
import { getTenantIdOrNull } from '@/lib/tenant/get-tenant'
import type { Database } from '@/types/supabase'

/**
 * Coada statisticii (promptul 54, §3): evenimentele pleacă grupat, după ce ecranul s-a liniștit, nu câte o scriere
 * fiecare chiar la deschidere. Omul, ferma, pagina și ora se iau când se produce evenimentul. Un eveniment nu pleacă
 * niciodată pe alt cont. La ascunderea paginii se trimite cu `keepalive`.
 */

type Insert = Database['public']['Tables']['analytics_events']['Insert']
export type EvenimentNou = Omit<Insert, 'tenant_id' | 'user_id' | 'created_at'>

type Cont = { userId: string; tenantId: string }
type Element = { rand: Insert | Omit<Insert, 'tenant_id' | 'user_id'>; cont: Cont | null | undefined; gata: Promise<void> }

/** Liniște după ultimul eveniment. */
const LINISTE_MS = 2000
/** Cât poate aștepta cel mai vechi eveniment, dacă altele vin într-una. */
const CEL_MULT_MS = 10_000
const LOT_MAXIM = 50

const coada: Element[] = []
let amanare: ReturnType<typeof setTimeout> | null = null
let limita: ReturnType<typeof setTimeout> | null = null
let ascultaPagina = false
let contTinut: Cont | null = null
/** Ultimul token văzut pe fiecare om: trimiterea de la ascunderea paginii nu mai are timp să-l ceară. */
const tokene = new Map<string, string>()

async function sesiunea() {
  const {
    data: { session },
  } = await getSupabase().auth.getSession()
  if (session?.user && session.access_token) tokene.set(session.user.id, session.access_token)
  return session
}

async function contulDeAcum(): Promise<Cont | null> {
  try {
    const user = (await sesiunea())?.user
    if (!user) return null
    // Ținut minte pe utilizator: după demo → cont nou, evenimentele nu mai pleacă pe ferma demo (promptul 50).
    if (contTinut?.userId === user.id) return contTinut
    const tenantId = await getTenantIdOrNull(getSupabase())
    // Dacă între timp s-a schimbat contul, ferma citită poate fi a celuilalt: evenimentul se pierde.
    if (!tenantId || (await sesiunea())?.user?.id !== user.id) return null
    contTinut = { userId: user.id, tenantId }
    return contTinut
  } catch {
    return null
  }
}

function opresteCeasurile() {
  if (amanare !== null) clearTimeout(amanare)
  if (limita !== null) clearTimeout(limita)
  amanare = limita = null
}

const cuCont = (elemente: Element[]) =>
  elemente.flatMap((e) => (e.cont ? [{ ...e.rand, tenant_id: e.cont.tenantId, user_id: e.cont.userId } as Insert] : []))

/** Trimite tot ce așteaptă. Nu aruncă: statistica nu strică nimic. */
export async function golesteCoada(): Promise<void> {
  opresteCeasurile()
  const lot = coada.splice(0)
  if (lot.length === 0) return
  try {
    await Promise.all(lot.map((e) => e.gata))
    const acum = (await sesiunea())?.user?.id
    // Doar ale omului de acum: ale altui cont s-ar scrie cu sesiunea greșită.
    const randuri = cuCont(lot).filter((rand) => rand.user_id === acum)
    if (randuri.length > 0) await getSupabase().from('analytics_events').insert(randuri, { defaultToNull: false })
  } catch {
    // statistica nu blochează nimic
  }
}

/** Pagina se ascunde sau pleacă: cerere directă, cu `keepalive`, fiecare rând cu tokenul omului lui. */
function trimiteCuKeepalive(elemente: Element[]) {
  const peOm = new Map<string, Insert[]>()
  for (const rand of cuCont(elemente)) peOm.set(rand.user_id, [...(peOm.get(rand.user_id) ?? []), rand])
  for (const [userId, randuri] of peOm) {
    const token = tokene.get(userId)
    if (!token) continue
    const coloane = [...new Set(randuri.flatMap((rand) => Object.keys(rand)))].map((c) => `"${c}"`).join(',')
    try {
      void fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/analytics_events?columns=${encodeURIComponent(coloane)}`, {
        method: 'POST',
        keepalive: true,
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal,missing=default',
        },
        body: JSON.stringify(randuri),
      }).catch(() => undefined)
    } catch {
      // la fel: statistica nu blochează nimic
    }
  }
}

function laAscundere() {
  opresteCeasurile()
  const lot = coada.splice(0)
  trimiteCuKeepalive(lot.filter((e) => e.cont !== undefined))
  const neaflate = lot.filter((e) => e.cont === undefined)
  if (neaflate.length > 0) void Promise.all(neaflate.map((e) => e.gata)).then(() => trimiteCuKeepalive(neaflate))
}

function pregatesteAscultarea() {
  if (ascultaPagina) return
  ascultaPagina = true
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') laAscundere()
  })
  window.addEventListener('pagehide', laAscundere)
}

/** Pune un eveniment în coadă. Pagina și ora se iau de apelant / aici, contul chiar acum. */
export function puneInCoada(eveniment: EvenimentNou): void {
  if (typeof window === 'undefined') return
  pregatesteAscultarea()
  const element: Element = { rand: { ...eveniment, created_at: new Date().toISOString() }, cont: undefined, gata: Promise.resolve() }
  element.gata = contulDeAcum().then((cont) => {
    element.cont = cont
  })
  coada.push(element)

  if (coada.length >= LOT_MAXIM) {
    void golesteCoada()
    return
  }
  if (amanare !== null) clearTimeout(amanare)
  amanare = setTimeout(() => void golesteCoada(), LINISTE_MS)
  limita ??= setTimeout(() => void golesteCoada(), CEL_MULT_MS)
}
