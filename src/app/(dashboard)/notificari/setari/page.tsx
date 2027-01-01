import { headers } from 'next/headers'

import { locValid } from '@/lib/meteo/loc'
import { ANTET } from '@/lib/auth/proxy-headers'
import { getFarmProfileOrNull } from '@/lib/setari/farm-profile-server'
import { createClient } from '@/lib/supabase/server'

import { CePrimestiPageClient } from './CePrimestiPageClient'

/** Alertele meteo pleacă doar pentru fermele cu locul salvat (Setări › Ferma). */
async function areLocSalvat(tenantId: string | null): Promise<boolean> {
  if (!tenantId) return false
  try {
    const supabase = await createClient()
    // Operatorul nu citește `tenant_settings` (promptul 48): primește doar „are loc”. Fără migrare, funcția lipsește și
    // tabelul se citește ca înainte.
    if ((await headers()).get(ANTET.memberRole) === 'operator') {
      const minim = await supabase.rpc('setari_pentru_module')
      if (!minim.error) return minim.data?.[0]?.are_loc === true
      if (minim.error.code !== 'PGRST202' && minim.error.code !== '42883') return false
    }
    const { data, error } = await supabase
      .from('tenant_settings')
      .select('latitudine_default, longitudine_default')
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (error || !data) return false
    return locValid(data.latitudine_default, data.longitudine_default) !== null
  } catch {
    return false
  }
}

export default async function NotificariSetariPage() {
  const farm = await getFarmProfileOrNull()
  const locSalvat = await areLocSalvat(farm?.tenantId ?? null)
  return <CePrimestiPageClient localitate={farm?.localitate ?? null} locSalvat={locSalvat} />
}
