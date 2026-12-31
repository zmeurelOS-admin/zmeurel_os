/**
 * Producția estimată pe parcelă (promptul 44, §1): coloanele estimării din `configurari_parcela_sezon`. Se cer doar când
 * există (`schema-features`, `estimareParcela`). Drepturile se aleg după modul, nu după „lista a venit goală”: estimarea
 * o vede cine vede parcela („Parcele” sau „Tratamente”), o scrie cine are „Scrie” pe Parcele; kg recoltate le vede cine
 * vede Recoltările.
 */
import { accessLevelForModule } from '@/lib/farm-members/access'
import { citesteModulul, getDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'
import type { EstimareSezon, RecoltareEstimare } from '@/lib/parcele/estimare'
import { citesteDupaDrepturi } from '@/lib/supabase/drum-minim'
import { getSupabase } from '@/lib/supabase/client'
import { getTenantId } from '@/lib/tenant/get-tenant'
import { pePagini } from '@/lib/supabase/toate-randurile'

const COLOANE = 'parcela_id,an,estimare_kg,estimare_kg_an2,estimare_kg_an1,nr_plante_sezon,data_recolta_an1'

export interface EstimariFerma {
  vede: boolean
  poateScrie: boolean
  vedeRecoltari: boolean
  estimari: EstimareSezon[]
}

const numar = (value: unknown) => (value === null || value === undefined ? null : Number(value))

/** Estimările fermei, pe toți anii (cel mult câteva rânduri pe parcelă). */
export async function getEstimari(): Promise<EstimariFerma> {
  const supabase = getSupabase()
  const drepturi = await getDrepturiSesiune(supabase)
  const vede = citesteModulul(drepturi, 'parcele') || citesteModulul(drepturi, 'tratamente')
  const poateScrie = !drepturi.operator || accessLevelForModule(drepturi.access, 'parcele') === 'write'
  const vedeRecoltari = citesteModulul(drepturi, 'recoltari')
  if (!vede) return { vede, poateScrie: false, vedeRecoltari, estimari: [] }

  const tenantId = await getTenantId(supabase)
  const { data, error } = await supabase.from('configurari_parcela_sezon').select(COLOANE).eq('tenant_id', tenantId).order('an', { ascending: false })
  if (error) throw error
  const estimari = (data ?? []).map((rand) => ({
    parcela_id: rand.parcela_id,
    an: rand.an,
    estimare_kg: numar(rand.estimare_kg),
    estimare_kg_an2: numar(rand.estimare_kg_an2),
    estimare_kg_an1: numar(rand.estimare_kg_an1),
    nr_plante_sezon: rand.nr_plante_sezon,
    data_recolta_an1: rand.data_recolta_an1,
  }))
  return { vede, poateScrie, vedeRecoltari, estimari }
}

export type PatchEstimare = Partial<Omit<EstimareSezon, 'parcela_id' | 'an'>>

/** Scrie doar coloanele primite, pe rândul (parcelă, an); restul configurării de sezon rămâne. */
export async function salveazaEstimare(parcelaId: string, an: number, patch: PatchEstimare): Promise<void> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const { error } = await supabase
    .from('configurari_parcela_sezon')
    .upsert({ tenant_id: tenantId, parcela_id: parcelaId, an, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'parcela_id,an' })
  if (error) {
    throw new Error(/row-level security|42501/i.test(error.message ?? '') ? 'Nu ai drept de scriere pe parcele.' : 'Estimarea nu s-a salvat. Încearcă din nou.')
  }
}

/** Recoltările unei parcele dintr-un an (pentru „anul trecut”). */
export async function getRecoltariParcelaAn(parcelaId: string, an: number): Promise<RecoltareEstimare[]> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const { data, error } = await pePagini((de, pana) =>
    supabase
      .from('recoltari')
      .select('id,parcela_id,data,kg_cal1,kg_cal2')
      .eq('tenant_id', tenantId)
      .eq('parcela_id', parcelaId)
      .gte('data', `${an}-01-01`)
      .lte('data', `${an}-12-31`)
      .order('data', { ascending: true })
      .order('id', { ascending: true })
      .range(de, pana),
  )
  if (error) throw error
  return data ?? []
}

/** Toate recoltările unei parcele (anii de pe fișă, la operator). */
export async function getRecoltariParcela(parcelaId: string): Promise<RecoltareEstimare[]> {
  return citesteDupaDrepturi('recoltari_pentru_module', {
    tabel: async () => {
      const supabase = getSupabase()
      const { data, error } = await pePagini((de, pana) =>
        supabase
          .from('recoltari')
          .select('id,parcela_id,data,kg_cal1,kg_cal2')
          .eq('parcela_id', parcelaId)
          .order('data', { ascending: true })
          .order('id', { ascending: true })
          .range(de, pana),
      )
      if (error) throw error
      return (data ?? []) as unknown as RecoltareEstimare[]
    },
    minim: (randuri) =>
      randuri
        .filter((rand) => rand.parcela_id === parcelaId)
        .map((rand) => ({ parcela_id: rand.parcela_id, data: rand.data, kg_cal1: rand.kg_cal1, kg_cal2: rand.kg_cal2 })),
  })
}
