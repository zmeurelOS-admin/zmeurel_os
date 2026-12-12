import type { SupabaseClient } from '@supabase/supabase-js'

import {
  accessLevelForModule,
  resolveFarmMemberAccess,
  type FarmMemberModule,
  type FarmMemberModuleAccess,
} from '@/lib/farm-members/access'
import type { Database } from '@/types/supabase'

/**
 * Drepturile utilizatorului curent, pentru funcțiile de query din browser (promptul 46): un tabel al unui modul pe care
 * operatorul nu-l are se citește prin funcția lui minimă (`src/lib/supabase/drum-minim.ts`).
 *
 * Vin de la server odată cu tenantul (`Providers`, din antetele proxy-ului), deci de obicei fără nicio cerere. După
 * `VALABILITATE_MS`, sau fără ele, se citesc din `farm_members`, cu aceleași reguli ca în proxy. Securitatea nu stă aici:
 * ce se poate citi hotărăște RLS; drepturile aleg doar drumul.
 */
export interface DrepturiSesiune {
  operator: boolean
  access: FarmMemberModuleAccess[]
}

/** Proprietarul citește mereu tabelele. */
const PROPRIETAR: DrepturiSesiune = { operator: false, access: [] }
const VALABILITATE_MS = 10 * 60_000

let memorie: { userId: string; promise: Promise<DrepturiSesiune>; expiraLa: number } | null = null

/** Golește drepturile ținute minte (delogare, schimbarea fermei, teste). */
export function resetDrepturiSesiune(): void {
  memorie = null
}

/** Drepturile rezolvate deja de server pentru sesiunea curentă. */
export function primeDrepturiSesiune(
  userId: string | null | undefined,
  memberRole: 'operator' | null | undefined,
  access: FarmMemberModuleAccess[] | undefined,
): void {
  if (typeof window === 'undefined' || !userId) return
  const drepturi = memberRole === 'operator' ? { operator: true, access: access ?? [] } : PROPRIETAR
  memorie = { userId, promise: Promise.resolve(drepturi), expiraLa: Date.now() + VALABILITATE_MS }
}

async function citesteDrepturi(supabase: SupabaseClient<Database>, userId: string): Promise<DrepturiSesiune> {
  const { data, error } = await (supabase as unknown as SupabaseClient)
    .from('farm_members')
    .select('modules_access')
    .eq('user_id', userId)
    .eq('is_active', true)
    .eq('role', 'operator')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data) return PROPRIETAR
  return {
    operator: true,
    access: resolveFarmMemberAccess((data as { modules_access: unknown }).modules_access, { legacyFallback: true }),
  }
}

async function utilizatorulSesiunii(supabase: SupabaseClient<Database>): Promise<string | null> {
  if (typeof supabase.auth?.getSession !== 'function') return null
  const { data } = await supabase.auth.getSession()
  return data.session?.user?.id ?? null
}

export async function getDrepturiSesiune(supabase: SupabaseClient<Database>): Promise<DrepturiSesiune> {
  const userId = await utilizatorulSesiunii(supabase)
  // Fără sesiune, cererea următoare e oricum refuzată de RLS; nu ghicim un operator.
  if (!userId) return PROPRIETAR
  if (memorie && memorie.userId === userId && memorie.expiraLa > Date.now()) return memorie.promise

  const promise = citesteDrepturi(supabase, userId)
  const intrare = { userId, promise, expiraLa: Date.now() + VALABILITATE_MS }
  memorie = intrare
  promise.catch(() => {
    if (memorie === intrare) memorie = null
  })
  return promise
}

/** Citește utilizatorul tabelele acestui modul? Proprietarul, mereu; operatorul, cu „Citește” sau „Scrie”. */
export function citesteModulul(drepturi: DrepturiSesiune, modul: FarmMemberModule): boolean {
  return !drepturi.operator || accessLevelForModule(drepturi.access, modul) !== null
}
