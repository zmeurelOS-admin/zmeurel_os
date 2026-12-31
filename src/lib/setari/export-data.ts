'use client'

import { track } from '@/lib/analytics/track'
import { faraFormula } from '@/lib/export/csv'
import { descarcaBlob } from '@/lib/export/fisiere'
import { getSupabase } from '@/lib/supabase/client'
import { citesteTot, esteTabelLipsa, type ClientCitire } from '@/lib/supabase/toate-randurile'
import { ziuaInRomania } from '@/lib/utils/bucharest-date'

/**
 * „Descarcă ferma în Excel” (promptul 53) și „Alte formate”: un fișier JSON cu tot (exportul GDPR), sau un CSV pe
 * categorie. Totul se face în browser, cu sesiunea omului: RLS hotărăște ce se poate citi.
 */

export type CsvModule = 'activitati' | 'cheltuieli' | 'vanzari' | 'recoltari' | 'clienti' | 'comenzi'

export const CSV_MODULES: Array<{ key: CsvModule; label: string; table: TabelFerma }> = [
  { key: 'recoltari', label: 'Recoltări', table: 'recoltari' },
  { key: 'comenzi', label: 'Comenzi', table: 'comenzi' },
  { key: 'clienti', label: 'Clienți', table: 'clienti' },
  { key: 'vanzari', label: 'Vânzări', table: 'vanzari' },
  { key: 'cheltuieli', label: 'Cheltuieli', table: 'cheltuieli_diverse' },
  { key: 'activitati', label: 'Activități', table: 'activitati_agricole' },
]

/**
 * Tot ce ține de fermă, pentru fișierul JSON. Un tabel nou cu `tenant_id` în care fermierul scrie ceva se adaugă aici.
 * Nu intră: legătura cu Google (are chei de acces), linkurile de invitație (tokenuri), evenimentele de măsurare.
 */
export const GDPR_TABLES = [
  'activitati_agricole',
  'activitati_extra_season',
  'ajustari_stoc',
  'ai_conversations',
  'alert_dismissals',
  'analize_fructe',
  'analize_fructe_parcele',
  'analize_fructe_substante',
  'aplicari_tratament',
  'aplicari_tratament_produse',
  'capcane_montate',
  'capcane_verificari',
  'cheltuieli_diverse',
  'cheltuieli_recurente',
  'clienti',
  'comenzi',
  'configurari_parcela_sezon',
  'crop_varieties',
  'crops',
  'culegatori',
  'culture_stage_logs',
  'culturi',
  'etape_cultura',
  'farm_members',
  'farmer_legal_docs',
  'investitii',
  'magazie_miscari',
  'magazie_produse',
  'memento_analize_sezon',
  'miscari_stoc',
  'nomenclatoare',
  'parcele',
  'parcele_planuri',
  'planuri_linii_exceptii',
  'planuri_linii_sarite',
  'planuri_tratament',
  'planuri_tratament_linie_produse',
  'planuri_tratament_linii',
  'produse',
  'produse_fitosanitare',
  'recoltari',
  'solar_climate_logs',
  'stadii_fenologice_parcela',
  'tenant_settings',
  'vanzari',
  'vanzari_butasi',
  'vanzari_butasi_items',
  'vanzari_butasi_plati',
  'vanzari_incasari',
] as const
export type TabelFerma = (typeof GDPR_TABLES)[number]

/** Coloana unică a tabelelor fără `id` (paginile au nevoie de o ordine care nu se schimbă). */
const ORDINE: Partial<Record<TabelFerma, string[]>> = {
  analize_fructe_parcele: ['analiza_id', 'parcela_id'],
  farmer_legal_docs: ['tenant_id'],
  magazie_produse: ['produs_id'],
  memento_analize_sezon: ['an'],
}
/** Doar coloanele astea (fără tokenul invitației). */
const COLOANE: Partial<Record<TabelFerma, string>> = {
  farm_members: 'id, tenant_id, user_id, role, name, phone, is_active, modules_access, created_at',
}

/** O listă sau un obiect (`plati_aplicate`) se scrie ca JSON, nu „[object Object]”. */
const textBrut = (value: unknown): string => (typeof value === 'object' ? JSON.stringify(value) : String(value))

function escapeCsvValue(value: unknown): string {
  const raw = value === null || value === undefined ? '' : typeof value === 'string' ? faraFormula(value) : textBrut(value)
  return `"${raw.replace(/"/g, '""')}"`
}

export function rowsToCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return ''
  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))))
  const headerLine = headers.map(escapeCsvValue).join(',')
  const lines = rows.map((row) => headers.map((key) => escapeCsvValue(row[key])).join(','))
  return [headerLine, ...lines].join('\n')
}

const downloadFile = (content: string, fileName: string, mimeType: string) => descarcaBlob(fileName, new Blob([content], { type: mimeType }))

type Interogare = {
  eq: (coloana: string, valoare: string) => Interogare
  order: (coloana: string, optiuni: { ascending: boolean }) => Interogare
  range: (de: number, pana: number) => PromiseLike<{ data: Record<string, unknown>[] | null; error: unknown }>
}

async function fetchTenantRows(table: TabelFerma, tenantId: string, onRows?: (count: number) => void): Promise<Record<string, unknown>[]> {
  const client = getSupabase() as unknown as ClientCitire
  let citite = 0
  return citesteTot<Record<string, unknown>>(async (de, pana) => {
    const baza = (client.from(table).select(COLOANE[table] ?? '*') as unknown as Interogare).eq('tenant_id', tenantId)
    const raspuns = await (ORDINE[table] ?? ['id']).reduce((q, coloana) => q.order(coloana, { ascending: true }), baza).range(de, pana)
    citite += raspuns.data?.length ?? 0
    onRows?.(citite)
    return raspuns
  })
}

/** Toată ferma, într-un singur fișier Excel. Ce nu s-a putut citi vine înapoi, ca omul să afle. */
export async function exportFermaExcel(input: {
  tenantId: string
  numeFerma: string
  onProgress?: (done: number, total: number) => void
}): Promise<{ foi: number; lipsesc: string[]; incomplete: string[] }> {
  const [{ citesteDateExcel }, { foiFerma, TABELE_EXCEL }, { fisierExcelFerma }] = await Promise.all([
    import('./excel/citire'),
    import('./excel/foi'),
    import('./excel/fisier'),
  ])
  const date = await citesteDateExcel(getSupabase() as unknown as ClientCitire, input.tenantId, input.onProgress)
  if (date.picate.length === TABELE_EXCEL.length) throw new Error('Nu am putut citi datele fermei. Verifică internetul și încearcă din nou.')
  const carte = foiFerma(date)
  const { nume, continut } = await fisierExcelFerma(carte, { numeFerma: input.numeFerma, azi: ziuaInRomania() })
  descarcaBlob(nume, new Blob([continut], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  track('export', { type: 'xlsx', module: 'all', rows: carte.foi.reduce((suma, foaie) => suma + foaie.randuri.length, 0) })
  return { foi: carte.foi.length, lipsesc: carte.lipsesc, incomplete: carte.incomplete }
}

/** Tot, într-un fișier JSON. */
export async function exportAllDataJson(input: {
  userId: string
  email: string
  tenantId: string
  onProgress?: (done: number, total: number) => void
}): Promise<{ necitite: number }> {
  const supabase = getSupabase()
  const nowIso = new Date().toISOString()
  const { data: tenantRow } = await supabase.from('tenants').select('*').eq('id', input.tenantId).maybeSingle()
  const { data: profileRow } = await supabase.from('profiles').select('*').eq('id', input.userId).maybeSingle()

  const tables: Record<string, unknown[]> = {}
  const errors: Record<string, string> = {}
  for (let index = 0; index < GDPR_TABLES.length; index += 1) {
    const table = GDPR_TABLES[index]
    try {
      tables[table] = await fetchTenantRows(table, input.tenantId)
    } catch (error) {
      // Un tabel care nu există încă în bază nu e o eroare a exportului: nu are ce lipsi.
      if (esteTabelLipsa(error)) continue
      errors[table] = (error as { message?: string })?.message || 'Nu s-a putut citi.'
      tables[table] = []
    }
    input.onProgress?.(index + 1, GDPR_TABLES.length)
  }

  const payload = {
    exported_at: nowIso,
    compliance: 'Regulamentul (UE) 2016/679 (GDPR)',
    user: { id: input.userId, email: input.email },
    tenant: tenantRow,
    profile: profileRow,
    tables,
    errors,
  }
  downloadFile(JSON.stringify(payload, null, 2), `caietul-fermei-date-${nowIso.slice(0, 10)}.json`, 'application/json;charset=utf-8')
  track('export', {
    type: 'json',
    module: 'all',
    rows: Object.values(tables).reduce((sum, tableRows) => sum + (tableRows?.length ?? 0), 0),
  })
  return { necitite: Object.keys(errors).length }
}

/** O categorie, ca tabel CSV. */
export async function exportModuleCsv(input: {
  module: CsvModule
  tenantId: string
  onRows?: (count: number) => void
}): Promise<void> {
  const config = CSV_MODULES.find((item) => item.key === input.module)
  if (!config) return
  const rows = await fetchTenantRows(config.table, input.tenantId, input.onRows)
  downloadFile(rowsToCsv(rows), `caietul-fermei-${input.module}-${ziuaInRomania()}.csv`, 'text/csv;charset=utf-8')
  track('export', { type: 'csv', module: input.module, rows: rows.length })
}
