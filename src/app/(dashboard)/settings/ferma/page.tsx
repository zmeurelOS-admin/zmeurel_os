import { locValid } from '@/lib/meteo/loc'
import { getFarmProfileOrNull } from '@/lib/setari/farm-profile-server'
import { createClient } from '@/lib/supabase/server'

import { FermaPageClient } from './FermaPageClient'

async function getSavedLocation(tenantId: string | null): Promise<{ lat: number; lng: number } | null> {
  if (!tenantId) return null
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('tenant_settings')
      .select('latitudine_default, longitudine_default')
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (error || !data) return null
    const loc = locValid(data.latitudine_default, data.longitudine_default)
    return loc ? { lat: loc.lat, lng: loc.lon } : null
  } catch {
    return null
  }
}

export default async function SettingsFermaPage() {
  const farm = await getFarmProfileOrNull()
  const location = await getSavedLocation(farm?.tenantId ?? null)
  return <FermaPageClient farm={farm} savedLocation={location} />
}
