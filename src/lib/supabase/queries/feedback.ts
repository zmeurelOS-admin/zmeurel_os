/** Întrebarea „Ce te-a încurcat până acum?” (promptul 50). Cine o primește hotărăște baza (`intreaba_feedback`). */
import { getSupabase } from '@/lib/supabase/client'
import { getTenantId } from '@/lib/tenant/get-tenant'

export type RaspunsFeedback =
  | { stare: 'nu_acum' }
  | { stare: 'raspuns'; mesaj: string; potSuna: boolean | null; telefon: string }

/** Orice eroare (și lipsa migrării) = nu întrebăm. */
export async function trebuieIntrebat(): Promise<boolean> {
  const { data, error } = await getSupabase().rpc('intreaba_feedback')
  return !error && data === true
}

export async function telefonDinProfil(userId: string): Promise<string> {
  const { data } = await getSupabase().from('profiles').select('phone').eq('id', userId).maybeSingle()
  return data?.phone?.trim() ?? ''
}

export async function trimiteFeedback(userId: string, raspuns: RaspunsFeedback): Promise<void> {
  const supabase = getSupabase()
  const { error } = await supabase.from('feedback_utilizatori').insert({
    user_id: userId,
    tenant_id: await getTenantId(supabase),
    stare: raspuns.stare,
    ...(raspuns.stare === 'raspuns'
      ? {
          mesaj: raspuns.mesaj.trim().slice(0, 1000) || null,
          pot_suna: raspuns.potSuna,
          telefon: raspuns.potSuna ? raspuns.telefon.trim().slice(0, 30) || null : null,
        }
      : {}),
  })
  // 23505: a răspuns deja de pe alt dispozitiv.
  if (error && error.code !== '23505') throw error
}
