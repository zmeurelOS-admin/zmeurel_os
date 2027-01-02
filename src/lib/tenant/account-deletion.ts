import type { getSupabaseAdmin } from '@/lib/supabase/admin'

type Admin = ReturnType<typeof getSupabaseAdmin>

/**
 * Ferma pe care „Șterge contul” are voie s-o șteargă: DOAR una al cărei proprietar e utilizatorul.
 * Nu se folosește `getTenantIdByUserId`: pentru un operator, acela întoarce ferma proprietarului (apartenența).
 */
export async function ownedTenantIdForDeletion(admin: Admin, userId: string): Promise<string | null> {
  const { data, error } = await admin
    .from('tenants')
    .select('id')
    .eq('owner_user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data?.id ?? null
}

/** Legăturile utilizatorului cu fermele altora (`farm_members`), care se șterg odată cu contul. */
export async function deleteFarmMemberships(admin: Admin, userId: string): Promise<void> {
  const { error } = await admin
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .from('farm_members' as any)
    .delete()
    .eq('user_id', userId)
  if (error) throw error
}

/**
 * `ai_usage_log` n-are cascadă nici spre `tenants`, nici spre `auth.users` și ar opri „Șterge contul” (promptul 57).
 * E doar jurnalul limitei de la „Din mesaj”.
 */
export async function deleteAiUsageLog(admin: Admin, coloana: 'tenant_id' | 'user_id', valoare: string): Promise<void> {
  const { error } = await admin.from('ai_usage_log' as unknown as 'alert_dismissals').delete().eq(coloana as never, valoare)
  if (error) throw error
}

/**
 * Rândurile omului pe care ștergerea din `auth.users` le-ar fi luat în cascadă. Anonimizarea păstrează rândul din
 * `auth.users`, deci le ștergem noi. `ai_conversations`, `profiles` și `farm_members` pleacă separat, în rută.
 */
export const TABELE_PERSONALE_LA_ANONIMIZARE = [
  'alert_dismissals',
  'analytics_events',
  'feedback',
  'integrations_google_contacts',
  'notificari_preferinte',
  'notifications',
  'push_subscriptions',
  'surse_inscriere',
] as const

/** Fiecare tabel se încearcă; întoarce ce n-a mers, ca să se raporteze, fără să oprească anonimizarea. */
export async function deletePersonalRows(admin: Admin, userId: string): Promise<string[]> {
  const nereusite: string[] = []
  for (const table of TABELE_PERSONALE_LA_ANONIMIZARE) {
    const { error } = await admin.from(table as unknown as 'alert_dismissals').delete().eq('user_id', userId)
    if (error) nereusite.push(`${table}: ${error.message}`)
  }
  return nereusite
}

/**
 * Șterge utilizatorul de tot. Doar dacă Auth refuză (a scris în ferma altcuiva: `created_by` → `auth.users`, fără
 * cascadă), contul se anonimizează („soft”): emailul și identitățile devin amprente, parola și sesiunile dispar, iar
 * rândul rămâne pentru chei. Auth nu spune codul bazei, deci orice refuz încearcă anonimizarea. Dacă pică și ea, aruncă.
 */
export async function deleteOrAnonymizeUser(
  admin: Admin,
  userId: string,
  raporteaza: (error: unknown) => void,
): Promise<void> {
  const { error } = await admin.auth.admin.deleteUser(userId)
  if (!error) return

  const nereusite = await deletePersonalRows(admin, userId)
  if (nereusite.length > 0) raporteaza(new Error(`Date personale neșterse la anonimizare: ${nereusite.join('; ')}`))

  const { error: softError } = await admin.auth.admin.deleteUser(userId, true)
  if (softError) throw softError
}

/**
 * `true` doar dacă utilizatorul e proprietarul fermei. Rutele care golesc, șterg sau redenumesc ferma o cer:
 * `getTenantId*` întoarce pentru un operator ferma în care lucrează, nu una a lui.
 */
export async function isFarmOwner(admin: Admin, tenantId: string, userId: string): Promise<boolean> {
  const { data, error } = await admin
    .from('tenants')
    .select('id')
    .eq('id', tenantId)
    .eq('owner_user_id', userId)
    .maybeSingle()
  if (error) throw error
  return Boolean(data?.id)
}
