/**
 * La contul nou, sursa se scrie o singură dată (`noteaza_sursa_inscriere`, promptul 50). Cu acord: prima vizită
 * întreagă. Fără: doar `utm_*` din adresă, fără id de vizitator. Fără migrare, apelul nu face nimic.
 */
import { esteEmailDemo, esteEmailOperator } from '@/lib/auth/domenii-ascunse'
import { VERSIUNE_TERMENI } from '@/lib/brand'
import { getSupabase } from '@/lib/supabase/client'

import { utmCurente } from './intrare'
import { pastreazaSursa } from './trimite'
import type { Json } from '@/types/supabase'

/** Doar în primele 24 de ore de la crearea contului (la fel verifică și funcția din bază). */
const FEREASTRA_MS = 24 * 3_600_000

let notatPentru: string | null = null

export async function noteazaSursaCont(
  user: { id: string; email?: string | null; created_at?: string | null },
  acum: number = Date.now(),
): Promise<void> {
  try {
    if (esteEmailDemo(user.email) || esteEmailOperator(user.email)) return
    const creat = Date.parse(user.created_at ?? '')
    if (!Number.isFinite(creat) || acum - creat > FEREASTRA_MS || notatPentru === user.id) return
    notatPentru = user.id
    // Cu acord, prima vizită păstrată; fără, doar campania din adresă.
    const sursa: Record<string, string> = {
      ...(pastreazaSursa() ?? utmCurente()),
      termeni_versiune: VERSIUNE_TERMENI,
    }
    const { error } = await getSupabase().rpc('noteaza_sursa_inscriere', { p_sursa: sursa as Json })
    if (error) notatPentru = null
  } catch {
    notatPentru = null
  }
}

export function __uitaContulNotatPentruTeste() {
  notatPentru = null
}
