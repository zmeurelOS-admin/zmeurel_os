import { citesteDateAnual } from '@/lib/supabase/queries/raport-anual'
import { createClient } from '@/lib/supabase/server'

import { RaportAnualPageClient } from './RaportAnualPageClient'

/** Raportul financiar anual (promptul 38-financiar, §4). Doar proprietarul: ruta urmează regulile lui `/rapoarte`. */
export default async function RaportAnualPage() {
  const supabase = await createClient()
  let date = null
  try {
    date = await citesteDateAnual(supabase)
  } catch (error) {
    console.error('[raport-anual] citirea datelor a eșuat', error)
  }
  return <RaportAnualPageClient date={date} />
}
