import { getSupabase } from "@/lib/supabase/client"
import { citesteDupaDrepturi, type RandMinim } from "@/lib/supabase/drum-minim"
import { getTenantId } from "@/lib/tenant/get-tenant"
import { completeazaCulturiSolar, solariiFaraCultura, type RandCulturaSolar } from "@/lib/parcele/culturi-solar"
import type { Tables, TablesInsert, TablesUpdate } from "@/types/supabase"
import { esteIdulExistent } from "@/lib/supabase/idempotency"

/** Coloane încărcate în listă / după insert / update (aliniat la dashboard și module). */
const PARCELA_LIST_SELECT =
  "id,id_parcela,nume_parcela,tip_fruct,soi_plantat,suprafata_m2,nr_plante,an_plantare,status,gps_lat,gps_lng,latitudine,longitudine,observatii,tip_unitate,cultura,soi,nr_randuri,distanta_intre_randuri,sistem_irigare,data_plantarii,created_at,created_by,updated_at,updated_by,tenant_id,data_origin,demo_seed_id,stadiu,rol,apare_in_dashboard,contribuie_la_productie,status_operational"
const PARCELA_LEGACY_SELECT =
  "id,id_parcela,nume_parcela,tip_fruct,soi_plantat,suprafata_m2,nr_plante,an_plantare,status,gps_lat,gps_lng,latitudine,longitudine,observatii,tip_unitate,cultura,soi,nr_randuri,distanta_intre_randuri,sistem_irigare,data_plantarii,created_at,created_by,updated_at,updated_by,tenant_id,data_origin,demo_seed_id,stadiu"

type SupabaseLikeError = {
  message?: string
  code?: string
  details?: string
  hint?: string
}

const isSchemaSelectMismatch = (error: unknown) => {
  const e = (error ?? {}) as SupabaseLikeError
  const message = (e.message ?? "").toLowerCase()
  return (
    e.code === "PGRST204" ||
    e.code === "42703" ||
    message.includes("schema cache") ||
    message.includes("could not find the") ||
    message.includes("status_operational") ||
    message.includes("apare_in_dashboard") ||
    message.includes("contribuie_la_productie") ||
    message.includes("rol")
  )
}

function withParcelaDashboardDefaults(row: Record<string, unknown>): Parcela {
  return {
    ...(row as Parcela),
    rol: (row.rol as string | null) ?? "comercial",
    apare_in_dashboard: (row.apare_in_dashboard as boolean | null) ?? true,
    contribuie_la_productie: (row.contribuie_la_productie as boolean | null) ?? true,
    status_operational: (row.status_operational as string | null) ?? "activ",
  }
}

export type Parcela = Tables<"parcele"> & {
  /** Doar la solarii: culturile active din tabelul `culturi`, puse la citire (nu e o coloană). */
  culturi_solar?: Array<{ cultura: string; soi: string | null; plante: number | null }>
}
export type ParcelaInsert = TablesInsert<"parcele">
export type ParcelaUpdate = TablesUpdate<"parcele">
// UI callers nu trimit `tenant_id`; helper-ul îl rezolvă din sesiune și îl injectează înainte de insert.
export type CreateParcelaInput = Omit<ParcelaInsert, 'tenant_id'>
export interface ParcelaDeleteImpact {
  recoltariCount: number
  activitatiCount: number
}

export async function getParcelaDeleteImpact(id: string): Promise<ParcelaDeleteImpact> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { count: recoltariCount, error: recoltariError } = await supabase
    .from("recoltari")
    .select("*", { count: "exact", head: true })
    .eq("parcela_id", id)
    .eq("tenant_id", tenantId)

  if (recoltariError) throw recoltariError

  const { count: activitatiCount, error: activitatiError } = await supabase
    .from("activitati_agricole")
    .select("*", { count: "exact", head: true })
    .eq("parcela_id", id)
    .eq("tenant_id", tenantId)

  if (activitatiError) throw activitatiError

  return {
    recoltariCount: recoltariCount ?? 0,
    activitatiCount: activitatiCount ?? 0,
  }
}

// =====================
// GET
// =====================

/**
 * Parcela din lista minimă a operatorului fără modulul Parcele (promptul 46): ce nu primește (observații, coordonate,
 * irigare) rămâne gol, iar ecranele celorlalte module nu le folosesc.
 */
function parcelaMinima(rand: RandMinim<"parcele_pentru_module">): Parcela {
  return withParcelaDashboardDefaults({
    observatii: null,
    gps_lat: null,
    gps_lng: null,
    latitudine: null,
    longitudine: null,
    nr_randuri: null,
    distanta_intre_randuri: null,
    sistem_irigare: null,
    data_plantarii: null,
    ...rand,
  })
}

/**
 * Cultura solariilor stă în tabelul `culturi`, nu pe parcelă: fără ea, o fermă doar cu solarii părea fără nicio
 * cultură (stoc, comenzi, stadii). Nefatal: la eroare solarul rămâne fără cultură, ca înainte.
 */
async function cuCulturileSolariilor(parcele: Parcela[]): Promise<Parcela[]> {
  const solarii = solariiFaraCultura(parcele)
  if (solarii.length === 0) return parcele
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from("culturi")
    .select("solar_id,tip_planta,soi,nr_plante,activa")
    .eq("tenant_id", await getTenantId(supabase))
    .in("solar_id", solarii)
    .order("created_at", { ascending: true })
  if (error) return parcele
  return completeazaCulturiSolar(parcele, (data ?? []) as RandCulturaSolar[])
}

/**
 * La fel, pe drumul minim (promptul 54): operatorul fără modulul Parcele nu citește `culturi`, deci le primește prin
 * `culturi_solar_pentru_module()`. Fără migrare citește tabelul (gol pentru el), iar solarul rămâne fără cultură.
 */
export async function cuCulturileSolariilorMinim<T extends Parameters<typeof completeazaCulturiSolar>[0][number]>(
  parcele: T[],
): Promise<T[]> {
  if (solariiFaraCultura(parcele).length === 0) return parcele
  try {
    const randuri = await citesteDupaDrepturi<"culturi_solar_pentru_module", RandCulturaSolar[]>("culturi_solar_pentru_module", {
      tabel: async () => [],
      minim: (rows) => rows as RandCulturaSolar[],
    })
    return completeazaCulturiSolar(parcele, randuri)
  } catch {
    return parcele
  }
}

export async function getParcele(): Promise<Parcela[]> {
  return citesteDupaDrepturi("parcele_pentru_module", {
    tabel: citesteParceleTabel,
    minim: (randuri) => cuCulturileSolariilorMinim(randuri.map(parcelaMinima)),
  })
}

async function citesteParceleTabel(): Promise<Parcela[]> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { data, error } = await supabase
    .from("parcele")
    .select(PARCELA_LIST_SELECT)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })

  if (!error) return cuCulturileSolariilor((data ?? []) as Parcela[])

  if (!isSchemaSelectMismatch(error)) throw error

  // Compat mode for linked environments where dashboard relevance columns are not yet applied.
  const { data: legacyData, error: legacyError } = await supabase
    .from("parcele")
    .select(PARCELA_LEGACY_SELECT)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })

  if (legacyError) throw legacyError

  return cuCulturileSolariilor(((legacyData ?? []) as Record<string, unknown>[]).map(withParcelaDashboardDefaults))
}

export async function getParcelaById(id: string): Promise<Parcela | null> {
  return citesteDupaDrepturi("parcele_pentru_module", {
    tabel: () => citesteParcelaTabel(id),
    minim: async (randuri) => {
      const rand = randuri.find((parcela) => parcela.id === id)
      return rand ? ((await cuCulturileSolariilorMinim([parcelaMinima(rand)]))[0] ?? null) : null
    },
  })
}

async function citesteParcelaTabel(id: string): Promise<Parcela | null> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { data, error } = await supabase
    .from('parcele')
    .select(PARCELA_LIST_SELECT)
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()

  if (!error) return data ? ((await cuCulturileSolariilor([data as Parcela]))[0] ?? null) : null

  if (!isSchemaSelectMismatch(error)) throw error

  const { data: legacyData, error: legacyError } = await supabase
    .from("parcele")
    .select(PARCELA_LEGACY_SELECT)
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .maybeSingle()

  if (legacyError) throw legacyError

  return legacyData ? withParcelaDashboardDefaults(legacyData as Record<string, unknown>) : null
}

// =====================
// CREATE
// =====================

/** `input.id` = cheia formularului: aceeași la reîncercare, deci o parcelă salvată cu răspunsul pierdut nu se dublează. */
export async function createParcela(
  input: CreateParcelaInput & { id?: string }
): Promise<Parcela> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { data, error } = await supabase
    .from("parcele")
    .insert({
      ...input,
      tenant_id: tenantId,
    })
    .select(PARCELA_LIST_SELECT)
    .single()

  if (input.id && esteIdulExistent(error)) {
    const existenta = await citesteParcelaTabel(input.id)
    if (existenta) return existenta
  }
  if (error) throw error

  return data
}

// =====================
// UPDATE
// =====================

export async function updateParcela(
  id: string,
  input: ParcelaUpdate
): Promise<Parcela> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { data, error } = await supabase
    .from("parcele")
    .update(input)
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .select(PARCELA_LIST_SELECT)
    .single()

  if (error) {
    throw error
  }

  return data
}

// =====================
// DELETE
// =====================

export async function deleteParcela(id: string): Promise<void> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { recoltariCount, activitatiCount } = await getParcelaDeleteImpact(id)

  // If any related records exist, throw a descriptive error
  if ((recoltariCount ?? 0) > 0 || (activitatiCount ?? 0) > 0) {
    const parts: string[] = []
    if ((recoltariCount ?? 0) > 0) parts.push(`${recoltariCount} recoltări`)
    if ((activitatiCount ?? 0) > 0) parts.push(`${activitatiCount} activități`)
    
    throw new Error(`Nu poți șterge parcela. Are ${parts.join(" și ")} asociate.`)
  }

  // Only proceed with delete if all counts are 0
  const { error } = await supabase
    .from("parcele")
    .delete()
    .eq("id", id)
    .eq("tenant_id", tenantId)

  if (error) throw error
}
