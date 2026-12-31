// src/app/(dashboard)/vanzari-butasi/page.tsx

import { createClient } from '@/lib/supabase/server'
import { getTenantIdOrNull } from '@/lib/tenant/get-tenant'
import { VanzariButasiPageClient } from './VanzariButasiPageClient'
import type { VanzareButasi } from '@/lib/supabase/queries/vanzari-butasi'
import { isSursaComandaButasi } from '@/lib/vanzari-butasi/sursa'
import { pePagini } from '@/lib/supabase/toate-randurile'

export default async function VanzariButasiPage() {
  const supabase = await createClient()
  const tenantId = await getTenantIdOrNull(supabase)

  if (!tenantId) {
    return (
      <VanzariButasiPageClient
        initialVanzari={[]}
        clienti={[]}
        parcele={[]}
      />
    )
  }

  const { data: vanzariButasi, error: vanzariError } = await pePagini((de, pana) => supabase
    .from('vanzari_butasi')
    .select(`
      id,
      id_vanzare_butasi,
      data,
      data_comanda,
      data_livrare_estimata,
      status,
      client_id,
      client_nume_manual,
      parcela_sursa_id,
      adresa_livrare,
      avans_suma,
      avans_data,
      total_lei,
      soi_butasi,
      cantitate_butasi,
      pret_unitar_lei,
      observatii,
      sursa_comanda,
      created_at,
      updated_at,
      tenant_id,
      vanzari_butasi_items (
        id,
        tenant_id,
        comanda_id,
        soi,
        cantitate,
        pret_unitar,
        subtotal,
        created_at
      )
    `)
    .eq('tenant_id', tenantId)
    .order('data_comanda', { ascending: false })
    .order('id', { ascending: true })
    .range(de, pana))

  if (vanzariError) {
    
  }

  const { data: clienti, error: clientiError } = await pePagini((de, pana) => supabase
    .from('clienti')
    .select('id, id_client, nume_client, telefon')
    .eq('tenant_id', tenantId)
    .order('id', { ascending: true })
    .range(de, pana))

  if (clientiError) {
    
  }

  const { data: parcele, error: parceleError } = await supabase
    .from('parcele')
    .select('id, id_parcela, nume_parcela')
    .eq('tenant_id', tenantId)

  if (parceleError) {
    
  }

  // Map raw Supabase rows: nested join comes back as `vanzari_butasi_items`, component expects `items`
  const safeVanzari: VanzareButasi[] = (vanzariButasi ?? []).map((row) => {
    const raw = row as unknown as VanzareButasi & {
      vanzari_butasi_items?: VanzareButasi['items']
      sursa_comanda?: string | null
    }
    return {
      ...raw,
      sursa_comanda: isSursaComandaButasi(raw.sursa_comanda) ? raw.sursa_comanda : null,
      items: raw.vanzari_butasi_items ?? [],
    }
  })
  const safeClienți = clienti ?? []
  const safeParcele = parcele ?? []

  return (
    <VanzariButasiPageClient
      initialVanzari={safeVanzari}
      clienti={safeClienți}
      parcele={safeParcele}
    />
  )
}
