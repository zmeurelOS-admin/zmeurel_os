/**
 * Setările pe fermă adăugate de migrarea `20261120090000_redesign_noapte.sql` în `tenant_settings`:
 * prețul standard pe perioade și ce arată Acasă.
 *
 * - `tenant_settings` poate să nu aibă rând pentru o fermă: se citește cu `maybeSingle`.
 * - Cât coloanele lipsesc, citirea întoarce valorile de rezervă, iar scrierea e refuzată (nu trimitem
 *   coloane pe care baza de date nu le are).
 */
import { useQuery } from '@tanstack/react-query'

import { loadSchemaFeaturesSafe } from '@/lib/schema-features'
import { citesteDupaDrepturi, type RandMinim } from '@/lib/supabase/drum-minim'
import { getSupabase } from '@/lib/supabase/client'
import { getTenantId } from '@/lib/tenant/get-tenant'

export type PerioadaPret = 'inceput' | 'varf' | 'mediu'
export type AcasaPerioadaMod = 'auto' | 'sezon' | 'extrasezon'

export interface AcasaExtrasezonAfiseaza {
  comenzi_butasi: boolean
  rest_incasat: boolean
  lucrari: boolean
  inghet: boolean
}

export interface FarmSettings {
  /** Coloanele de preț standard există (se pot schimba din Setări). */
  pretStandardConfigurabil: boolean
  pretInceput: number | null
  pretVarf: number | null
  pretMediu: number | null
  pretPerioada: PerioadaPret | null
  /** Coloanele de prag „Sigur?” există (promptul 38-financiar, §1). */
  pragConfigurabil: boolean
  /** Pragurile fixe din Setări; `null` = pragul relativ la prețul standard. */
  pretPragMinim: number | null
  pretPragMaxim: number | null

  /** Coloanele pentru perioada Acasă există. */
  acasaConfigurabil: boolean
  acasaPerioadaMod: AcasaPerioadaMod
  extrasezonInceputLa: string | null
  extrasezonAmanatPana: string | null
  /** Lună-zi, ex. `10-25`. */
  extrasezonIntrebareDin: string
  acasaExtrasezonAfiseaza: AcasaExtrasezonAfiseaza
}

export const EXTRASEZON_INTREBARE_DIN_IMPLICIT = '10-25'

export const ACASA_EXTRASEZON_TOATE: AcasaExtrasezonAfiseaza = {
  comenzi_butasi: true,
  rest_incasat: true,
  lucrari: true,
  inghet: true,
}

export const FARM_SETTINGS_REZERVA: FarmSettings = {
  pretStandardConfigurabil: false,
  pretInceput: null,
  pretVarf: null,
  pretMediu: null,
  pretPerioada: null,
  pragConfigurabil: false,
  pretPragMinim: null,
  pretPragMaxim: null,
  acasaConfigurabil: false,
  acasaPerioadaMod: 'auto',
  extrasezonInceputLa: null,
  extrasezonAmanatPana: null,
  extrasezonIntrebareDin: EXTRASEZON_INTREBARE_DIN_IMPLICIT,
  acasaExtrasezonAfiseaza: ACASA_EXTRASEZON_TOATE,
}

const PRET_COLUMNS = [
  'pret_standard_inceput_lei_kg',
  'pret_standard_varf_lei_kg',
  'pret_standard_mediu_lei_kg',
  'pret_standard_perioada',
] as const

const PRAG_COLUMNS = ['pret_prag_minim_lei_kg', 'pret_prag_maxim_lei_kg'] as const

const ACASA_COLUMNS = [
  'acasa_perioada_mod',
  'extrasezon_inceput_la',
  'extrasezon_amanat_pana',
  'extrasezon_intrebare_din',
  'acasa_extrasezon_afiseaza',
] as const

type SettingsRow = Partial<
  Record<(typeof PRET_COLUMNS)[number] | (typeof PRAG_COLUMNS)[number] | (typeof ACASA_COLUMNS)[number], unknown>
>

const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

function toPrice(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : null
}

function toIsoDay(value: unknown): string | null {
  const text = typeof value === 'string' ? value.slice(0, 10) : ''
  return ISO_DAY.test(text) ? text : null
}

function toAfiseaza(value: unknown): AcasaExtrasezonAfiseaza {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ACASA_EXTRASEZON_TOATE
  const raw = value as Record<string, unknown>
  // O cheie lipsă înseamnă „arată”: doar `false` scris explicit ascunde.
  return {
    comenzi_butasi: raw.comenzi_butasi !== false,
    rest_incasat: raw.rest_incasat !== false,
    lucrari: raw.lucrari !== false,
    inghet: raw.inghet !== false,
  }
}

/** Funcție pură: rândul din `tenant_settings` (sau `null`) → setările, cu rezervele puse. */
export function mapFarmSettings(
  row: SettingsRow | null,
  has: { pretStandard: boolean; acasaPerioada: boolean; pretObligatoriu?: boolean },
): FarmSettings {
  const cuPraguri = has.pretObligatoriu === true
  const perioada = row?.pret_standard_perioada
  const mod = row?.acasa_perioada_mod
  const intrebare = row?.extrasezon_intrebare_din
  return {
    pretStandardConfigurabil: has.pretStandard,
    pretInceput: has.pretStandard ? toPrice(row?.pret_standard_inceput_lei_kg) : null,
    pretVarf: has.pretStandard ? toPrice(row?.pret_standard_varf_lei_kg) : null,
    pretMediu: has.pretStandard ? toPrice(row?.pret_standard_mediu_lei_kg) : null,
    pretPerioada:
      has.pretStandard && (perioada === 'inceput' || perioada === 'varf' || perioada === 'mediu') ? perioada : null,
    pragConfigurabil: cuPraguri,
    pretPragMinim: cuPraguri ? toPrice(row?.pret_prag_minim_lei_kg) : null,
    pretPragMaxim: cuPraguri ? toPrice(row?.pret_prag_maxim_lei_kg) : null,
    acasaConfigurabil: has.acasaPerioada,
    acasaPerioadaMod: has.acasaPerioada && (mod === 'sezon' || mod === 'extrasezon') ? mod : 'auto',
    extrasezonInceputLa: has.acasaPerioada ? toIsoDay(row?.extrasezon_inceput_la) : null,
    extrasezonAmanatPana: has.acasaPerioada ? toIsoDay(row?.extrasezon_amanat_pana) : null,
    extrasezonIntrebareDin:
      has.acasaPerioada && typeof intrebare === 'string' && MONTH_DAY.test(intrebare)
        ? intrebare
        : EXTRASEZON_INTREBARE_DIN_IMPLICIT,
    acasaExtrasezonAfiseaza: has.acasaPerioada ? toAfiseaza(row?.acasa_extrasezon_afiseaza) : ACASA_EXTRASEZON_TOATE,
  }
}

type LooseTable = {
  select: (columns: string) => {
    eq: (column: string, value: string) => {
      maybeSingle: () => PromiseLike<{ data: SettingsRow | null; error: { message?: string } | null }>
    }
  }
  upsert: (values: Record<string, unknown>, options: { onConflict: string }) => SettingsUpsertBuilder
}

export interface SettingsUpsertBuilder {
  select: (columns: string) => PromiseLike<{ data: unknown[] | null; error: { message?: string; code?: string } | null }>
}

export interface SettingsWriteTable {
  upsert: (values: Record<string, unknown>, options: { onConflict: string }) => SettingsUpsertBuilder
}

function settingsTable(): LooseTable {
  return (getSupabase() as unknown as { from: (table: string) => LooseTable }).from('tenant_settings')
}

/** Mesajul pe care îl vede utilizatorul când scrierea în `tenant_settings` pică (RLS, rețea, rând nescris). */
export const SAVE_ERROR_MESSAGE = 'Nu s-a putut salva. Încearcă din nou.'

/**
 * Scrie un rând în `tenant_settings` și confirmă că s-a scris: cere rândul înapoi (`select`), ca o scriere
 * refuzată tăcut (0 rânduri) să nu treacă drept salvare. Orice eșec (eroare, excepție de rețea, 0 rânduri)
 * aruncă `SAVE_ERROR_MESSAGE`; cauza rămâne în `cause` și în consolă.
 */
export async function writeTenantSettings(
  table: SettingsWriteTable,
  tenantId: string,
  values: Record<string, unknown>,
): Promise<void> {
  let result: Awaited<ReturnType<SettingsUpsertBuilder['select']>>
  try {
    result = await table.upsert({ tenant_id: tenantId, ...values }, { onConflict: 'tenant_id' }).select('tenant_id')
  } catch (cause) {
    console.error('[tenant_settings] scrierea a eșuat', cause)
    throw new Error(SAVE_ERROR_MESSAGE, { cause })
  }
  if (result.error) {
    console.error('[tenant_settings] scrierea a fost refuzată', result.error)
    throw new Error(SAVE_ERROR_MESSAGE, { cause: result.error })
  }
  if (!Array.isArray(result.data) || result.data.length === 0) {
    console.error('[tenant_settings] scrierea nu a întors niciun rând')
    throw new Error(SAVE_ERROR_MESSAGE)
  }
}

/** `tenant_settings` pentru fermă curentă, cu confirmarea scrierii (vezi `writeTenantSettings`). */
export async function saveTenantSettingsRow(values: Record<string, unknown>): Promise<void> {
  let tenantId: string
  try {
    tenantId = await getTenantId(getSupabase())
  } catch (cause) {
    console.error('[tenant_settings] ferma nu s-a putut afla', cause)
    throw new Error(SAVE_ERROR_MESSAGE, { cause })
  }
  await writeTenantSettings(settingsTable(), tenantId, values)
}

/**
 * Rândul din `setari_pentru_module()` (operatorul, promptul 48) în forma tabelului. Vine doar prețul perioadei active
 * (fără perioadă = început de sezon, ca în `resolvePretStandard`) și pragurile; restul rămâne pe implicit.
 */
export function randDinSetariMinime(minim: RandMinim<'setari_pentru_module'> | null | undefined): SettingsRow | null {
  if (!minim) return null
  const perioada = minim.pret_standard_perioada
  const activa: PerioadaPret = perioada === 'varf' || perioada === 'mediu' ? perioada : 'inceput'
  return {
    pret_standard_perioada: perioada,
    [`pret_standard_${activa}_lei_kg`]: minim.pret_standard_activ_lei_kg,
    pret_prag_minim_lei_kg: minim.pret_prag_minim_lei_kg,
    pret_prag_maxim_lei_kg: minim.pret_prag_maxim_lei_kg,
  }
}

export async function getFarmSettings(): Promise<FarmSettings> {
  const features = await loadSchemaFeaturesSafe()
  const has = {
    pretStandard: features.pretStandard,
    acasaPerioada: features.acasaPerioada,
    pretObligatoriu: features.pretObligatoriu,
  }
  const columns = [
    ...(has.pretStandard ? PRET_COLUMNS : []),
    ...(has.pretObligatoriu ? PRAG_COLUMNS : []),
    ...(has.acasaPerioada ? ACASA_COLUMNS : []),
  ]
  if (columns.length === 0) return FARM_SETTINGS_REZERVA

  return citesteDupaDrepturi('setari_pentru_module', {
    tabel: async () => {
      const tenantId = await getTenantId(getSupabase())
      const { data, error } = await settingsTable().select(columns.join(',')).eq('tenant_id', tenantId).maybeSingle()
      if (error) throw new Error(error.message || 'Setările fermei nu s-au încărcat.')
      return mapFarmSettings(data, has)
    },
    minim: (randuri) => mapFarmSettings(randDinSetariMinime(randuri[0]), has),
  })
}

export interface FarmSettingsPatch {
  pretInceput?: number | null
  pretVarf?: number | null
  pretMediu?: number | null
  pretPerioada?: PerioadaPret | null
  pretPragMinim?: number | null
  pretPragMaxim?: number | null
  acasaPerioadaMod?: AcasaPerioadaMod
  extrasezonInceputLa?: string | null
  extrasezonAmanatPana?: string | null
  extrasezonIntrebareDin?: string
  acasaExtrasezonAfiseaza?: AcasaExtrasezonAfiseaza
}

const PATCH_COLUMNS: Record<
  keyof FarmSettingsPatch,
  { column: string; group: 'pretStandard' | 'acasaPerioada' | 'pretObligatoriu' }
> = {
  pretInceput: { column: 'pret_standard_inceput_lei_kg', group: 'pretStandard' },
  pretVarf: { column: 'pret_standard_varf_lei_kg', group: 'pretStandard' },
  pretMediu: { column: 'pret_standard_mediu_lei_kg', group: 'pretStandard' },
  pretPerioada: { column: 'pret_standard_perioada', group: 'pretStandard' },
  pretPragMinim: { column: 'pret_prag_minim_lei_kg', group: 'pretObligatoriu' },
  pretPragMaxim: { column: 'pret_prag_maxim_lei_kg', group: 'pretObligatoriu' },
  acasaPerioadaMod: { column: 'acasa_perioada_mod', group: 'acasaPerioada' },
  extrasezonInceputLa: { column: 'extrasezon_inceput_la', group: 'acasaPerioada' },
  extrasezonAmanatPana: { column: 'extrasezon_amanat_pana', group: 'acasaPerioada' },
  extrasezonIntrebareDin: { column: 'extrasezon_intrebare_din', group: 'acasaPerioada' },
  acasaExtrasezonAfiseaza: { column: 'acasa_extrasezon_afiseaza', group: 'acasaPerioada' },
}

/**
 * Scrie doar câmpurile primite. `tenant_settings` are `unique (tenant_id)` (migrarea `2026033004`),
 * deci `upsert` pe `tenant_id` creează rândul dacă lipsește, fără să atingă celelalte coloane.
 */
export async function saveFarmSettings(patch: FarmSettingsPatch): Promise<void> {
  const features = await loadSchemaFeaturesSafe()
  const values: Record<string, unknown> = {}
  for (const key of Object.keys(patch) as Array<keyof FarmSettingsPatch>) {
    const target = PATCH_COLUMNS[key]
    if (!target || patch[key] === undefined) continue
    if (!features[target.group]) {
      throw new Error('Setarea se activează după actualizarea bazei de date.')
    }
    values[target.column] = patch[key]
  }
  if (Object.keys(values).length === 0) return

  await saveTenantSettingsRow(values)
}

export const farmSettingsQueryKey = ['farm-settings'] as const

/** Setările fermei, cu rezervele puse cât se încarcă sau la eroare. */
export function useFarmSettings(): { settings: FarmSettings; isLoading: boolean } {
  const { data, isLoading } = useQuery({
    queryKey: farmSettingsQueryKey,
    queryFn: getFarmSettings,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  })
  return { settings: data ?? FARM_SETTINGS_REZERVA, isLoading }
}
