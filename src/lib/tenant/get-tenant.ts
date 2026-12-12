import type { SupabaseClient } from '@supabase/supabase-js'

import { resetDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'
import type { Database } from '@/types/supabase'

type TenantSummary = Pick<Database['public']['Tables']['tenants']['Row'], 'id' | 'nume_ferma'>

async function getProfileTenantRow(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<{ tenant_id: string | null } | null> {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', userId)
    .maybeSingle()

  if (profileError) {
    throw profileError
  }

  return profile
}

async function getOwnedTenantIdOrNull(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<string | null> {
  const { data: tenant, error } = await supabase
    .from('tenants')
    .select('id')
    .eq('owner_user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (error) {
    throw error
  }

  return tenant?.id ?? null
}

async function getOperatorTenantIdOrNull(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<string | null> {
  const farmMembersClient = supabase as SupabaseClient<Database> & {
    from(table: 'farm_members'): ReturnType<SupabaseClient<Database>['from']>
  }
  const { data: member, error } = await farmMembersClient
    .from('farm_members')
    .select('tenant_id')
    .eq('user_id', userId)
    .eq('is_active', true)
    .eq('role', 'operator')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (error) {
    throw error
  }

  return (member as { tenant_id?: string | null } | null)?.tenant_id ?? null
}

export async function getTenantIdByUserId(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<string> {
  const tenantId = await getTenantIdByUserIdOrNull(supabase, userId)

  if (!tenantId) {
    throw new Error('Tenant indisponibil pentru utilizatorul curent.')
  }

  return tenantId
}

export async function getTenantIdByUserIdOrNull(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<string | null> {
  const operatorTenantId = await getOperatorTenantIdOrNull(supabase, userId)
  if (operatorTenantId) {
    return operatorTenantId
  }

  const ownedTenantId = await getOwnedTenantIdOrNull(supabase, userId)
  if (ownedTenantId) {
    return ownedTenantId
  }

  const profile = await getProfileTenantRow(supabase, userId)
  return profile?.tenant_id ?? null
}

/**
 * Rezolvă tenant-ul pentru un user despre care apelantul a stabilit DEJA că nu
 * e operator activ (owned tenant → `profiles.tenant_id`), sărind peste
 * sub-query-ul de operator din {@link getTenantIdByUserIdOrNull}.
 *
 * A se folosi EXCLUSIV când non-operator e deja confirmat printr-un query
 * `farm_members` reușit (ex. `src/proxy.ts`, care rulează deja acel query pe
 * fiecare request). Pentru orice alt apelant, folosește
 * {@link getTenantIdByUserIdOrNull} — apelarea acesteia pentru un operator ar
 * rezolva greșit la tenant-ul owned/profil.
 */
export async function getNonOperatorTenantIdOrNull(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<string | null> {
  const ownedTenantId = await getOwnedTenantIdOrNull(supabase, userId)
  if (ownedTenantId) {
    return ownedTenantId
  }

  const profile = await getProfileTenantRow(supabase, userId)
  return profile?.tenant_id ?? null
}

export async function getTenantByIdOrNull(
  supabase: SupabaseClient<Database>,
  tenantId: string | null
): Promise<TenantSummary | null> {
  if (!tenantId) {
    return null
  }

  const { data: tenant, error: tenantError } = await supabase
    .from('tenants')
    .select('id,nume_ferma')
    .eq('id', tenantId)
    .maybeSingle()

  if (tenantError) {
    throw tenantError
  }

  return tenant
}

export async function getTenantByUserIdOrNull(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<TenantSummary | null> {
  const tenantId = await getTenantIdByUserIdOrNull(supabase, userId)
  return getTenantByIdOrNull(supabase, tenantId)
}

// ─── Tenantul ținut minte în browser ───
//
// Fiecare funcție de query cheamă `getTenantId`. Fără memorie, fiecare apel însemna 3 cereri (`auth/v1/user`,
// `farm_members`, `tenants`) ÎNAINTEA interogării propriu-zise: pe Acasă, ~40 din ~70 de cereri.
// În browser, tenantul se rezolvă o singură dată pe utilizator:
// - utilizatorul vine din sesiunea locală (`auth.getSession()`, fără rețea); alt utilizator = altă intrare;
// - rezultatul se ține în modul, cel mult `TENANT_CACHE_TTL_MS` (un operator scos din fermă nu rămâne agățat);
// - `primeTenantIdCache` îl primește gata rezolvat de server (proxy → layout), deci de obicei zero cereri;
// - `resetTenantIdCache` îl golește la delogare și la acceptarea unei invitații.
// Pe server (API, componente server) nu se ține nimic: fiecare cerere își verifică utilizatorul cu `getUser()`.
// Securitatea nu se schimbă: accesul la date îl hotărăște RLS pe server, nu `tenant_id`-ul trimis de client.

const TENANT_CACHE_TTL_MS = 10 * 60_000

type TenantCacheEntry = { userId: string; promise: Promise<string | null>; expiresAt: number }

let tenantCache: TenantCacheEntry | null = null

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

/** Golește tenantul și drepturile ținute minte (delogare, schimbarea fermei, teste). */
export function resetTenantIdCache(): void {
  tenantCache = null
  resetDrepturiSesiune()
}

/** Tenantul rezolvat deja de server pentru sesiunea curentă: următoarele `getTenantId` nu mai fac cereri. */
export function primeTenantIdCache(userId: string | null | undefined, tenantId: string | null | undefined): void {
  if (!isBrowser() || !userId || !tenantId) return
  tenantCache = { userId, promise: Promise.resolve(tenantId), expiresAt: Date.now() + TENANT_CACHE_TTL_MS }
}

/** Utilizatorul sesiunii din browser, fără rețea. `null` dacă nu există sesiune sau clientul nu o poate citi. */
async function getBrowserSessionUserId(supabase: SupabaseClient<Database>): Promise<string | null> {
  if (!isBrowser() || typeof supabase.auth?.getSession !== 'function') return null
  try {
    const { data } = await supabase.auth.getSession()
    return data.session?.user?.id ?? null
  } catch {
    return null
  }
}

/**
 * Aceeași regulă ca `getTenantIdByUserIdOrNull` (operator → fermă proprie → profil), dar cu primele două
 * întrebări puse deodată: în browser, interogările paginii așteaptă după răspuns, deci contează fiecare drum.
 */
async function resolveTenantIdInBrowser(supabase: SupabaseClient<Database>, userId: string): Promise<string | null> {
  const [operatorTenantId, ownedTenantId] = await Promise.all([
    getOperatorTenantIdOrNull(supabase, userId),
    getOwnedTenantIdOrNull(supabase, userId),
  ])
  if (operatorTenantId) return operatorTenantId
  if (ownedTenantId) return ownedTenantId

  const profile = await getProfileTenantRow(supabase, userId)
  return profile?.tenant_id ?? null
}

function getCachedTenantIdOrNull(supabase: SupabaseClient<Database>, userId: string): Promise<string | null> {
  if (tenantCache && tenantCache.userId === userId && tenantCache.expiresAt > Date.now()) {
    return tenantCache.promise
  }

  const promise = resolveTenantIdInBrowser(supabase, userId)
  const entry: TenantCacheEntry = { userId, promise, expiresAt: Date.now() + TENANT_CACHE_TTL_MS }
  tenantCache = entry
  // O eroare sau „fără tenant” nu rămâne în memorie: următorul apel încearcă din nou.
  const forget = () => {
    if (tenantCache === entry) tenantCache = null
  }
  promise.then((tenantId) => {
    if (!tenantId) forget()
  }, forget)
  return promise
}

export async function getTenantId(supabase: SupabaseClient<Database>): Promise<string> {
  const sessionUserId = await getBrowserSessionUserId(supabase)
  if (sessionUserId) {
    const tenantId = await getCachedTenantIdOrNull(supabase, sessionUserId)
    if (!tenantId) {
      throw new Error('Tenant indisponibil pentru utilizatorul curent.')
    }
    return tenantId
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user?.id) {
    throw new Error('Neautorizat')
  }

  return getTenantIdByUserId(supabase, user.id)
}

export async function getTenantIdOrNull(supabase: SupabaseClient<Database>): Promise<string | null> {
  const sessionUserId = await getBrowserSessionUserId(supabase)
  if (sessionUserId) {
    return getCachedTenantIdOrNull(supabase, sessionUserId)
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user?.id) {
    return null
  }

  return getTenantIdByUserIdOrNull(supabase, user.id)
}
