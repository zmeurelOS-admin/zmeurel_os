// src/lib/supabase/queries/vanzari-butasi.ts

import type { MetodaPlata } from '@/lib/rapoarte/registru/tipuri'
import { cuMetoda } from '@/lib/supabase/metoda-antet'
import { getSupabase } from '../client'
import { getTenantId } from '@/lib/tenant/get-tenant'
import { SURSE_COMANDA_BUTASI, isSursaComandaButasi, type SursaComandaButasi } from '@/lib/vanzari-butasi/sursa'
import { pePagini } from '@/lib/supabase/toate-randurile'

export const VANZARE_BUTASI_STATUSES = ['noua', 'confirmata', 'pregatita', 'livrata', 'anulata'] as const

export type VanzareButasiStatus = (typeof VANZARE_BUTASI_STATUSES)[number]

export { SURSE_COMANDA_BUTASI, isSursaComandaButasi, type SursaComandaButasi }

export const SURSA_COMANDA_BUTASI_LABELS: Record<SursaComandaButasi, string> = {
  whatsapp: 'WhatsApp',
  telefon: 'Telefon',
  messenger: 'Messenger',
  instagram: 'Instagram',
  facebook: 'Facebook',
  personal: 'Personal',
  altul: 'Altul',
}

export interface VanzareButasiItem {
  id: string
  tenant_id: string
  comanda_id: string
  soi: string
  cantitate: number
  pret_unitar: number
  subtotal: number
  created_at: string
}

export interface VanzareButasi {
  id: string
  id_vanzare_butasi: string
  data: string
  data_comanda: string
  data_livrare_estimata: string | null
  status: VanzareButasiStatus
  client_id: string | null
  client_nume_manual: string | null
  parcela_sursa_id: string | null
  adresa_livrare: string | null
  avans_suma: number
  avans_data: string | null
  total_lei: number
  observatii: string | null
  soi_butasi: string | null
  cantitate_butasi: number
  pret_unitar_lei: number
  sursa_comanda: SursaComandaButasi | null
  created_at: string
  updated_at: string
  tenant_id: string | null
  items: VanzareButasiItem[]
}

export interface VanzareButasiItemInput {
  soi: string
  cantitate: number
  pret_unitar: number
}

export interface CreateVanzareButasiInput {
  data_comanda: string
  data_livrare_estimata?: string | null
  status?: VanzareButasiStatus
  client_id?: string | null
  client_nume_manual?: string | null
  parcela_sursa_id?: string | null
  adresa_livrare?: string | null
  observatii?: string | null
  avans_suma?: number
  avans_data?: string | null
  /** Cum s-a plătit, pentru jurnalul de încasări (antet, promptul 43). */
  metoda?: MetodaPlata | null
  sursa_comanda?: SursaComandaButasi | null
  items: VanzareButasiItemInput[]
}

export interface UpdateVanzareButasiInput {
  data_comanda?: string
  data_livrare_estimata?: string | null
  status?: VanzareButasiStatus
  client_id?: string | null
  parcela_sursa_id?: string | null
  adresa_livrare?: string | null
  observatii?: string | null
  avans_suma?: number
  avans_data?: string | null
  /** Cum s-a plătit, pentru jurnalul de încasări (antet, promptul 43). */
  metoda?: MetodaPlata | null
  sursa_comanda?: SursaComandaButasi | null
  items?: VanzareButasiItemInput[]
}

interface NormalizedItemsResult {
  items: Array<Pick<VanzareButasiItem, 'soi' | 'cantitate' | 'pret_unitar' | 'subtotal'>>
  totalLei: number
  totalCantitate: number
}

interface RawVanzareButasiRow {
  id: string
  id_vanzare_butasi: string
  data: string
  data_comanda: string
  data_livrare_estimata: string | null
  status: string
  client_id: string | null
  client_nume_manual: string | null
  parcela_sursa_id: string | null
  adresa_livrare: string | null
  avans_suma: number
  avans_data: string | null
  total_lei: number
  observatii: string | null
  soi_butasi: string | null
  cantitate_butasi: number
  pret_unitar_lei: number
  sursa_comanda?: string | null
  created_at: string
  updated_at: string
  tenant_id: string | null
  vanzari_butasi_items?: VanzareButasiItem[] | null
}

type SupabaseLikeError = {
  message?: string
  code?: string
  details?: string
  hint?: string
  error?: unknown
  cause?: unknown
  statusText?: string
}

function extractErrorParts(error: unknown): SupabaseLikeError {
  if (error instanceof Error) {
    const withCause = error as Error & { cause?: unknown }
    const causeParts = withCause.cause ? extractErrorParts(withCause.cause) : {}

    return {
      message: error.message || causeParts.message,
      code: causeParts.code,
      details: causeParts.details,
      hint: causeParts.hint,
      statusText: causeParts.statusText,
      error: causeParts.error,
      cause: withCause.cause,
    }
  }

  const e = (error ?? {}) as SupabaseLikeError
  if (e.error) {
    const nested = extractErrorParts(e.error)
    return {
      ...nested,
      message: e.message || nested.message,
      code: e.code || nested.code,
      details: e.details || nested.details,
      hint: e.hint || nested.hint,
      statusText: e.statusText || nested.statusText,
      error: e.error,
      cause: e.cause,
    }
  }

  if (e.cause) {
    const nested = extractErrorParts(e.cause)
    return {
      ...nested,
      message: e.message || nested.message,
      code: e.code || nested.code,
      details: e.details || nested.details,
      hint: e.hint || nested.hint,
      statusText: e.statusText || nested.statusText,
      error: e.error,
      cause: e.cause,
    }
  }

  return e
}

function isSchemaCacheMismatch(error: unknown): boolean {
  const e = extractErrorParts(error)
  const message = (e.message ?? '').toLowerCase()
  return (
    e?.code === 'PGRST204' ||
    e?.code === '42703' ||
    message.includes('schema cache') ||
    message.includes('could not find the')
  )
}

function toReadableError(error: unknown, fallbackMessage: string): Error & {
  code?: string
  details?: string
  hint?: string
  isSchemaCacheError?: boolean
} {
  const e = extractErrorParts(error)

  let serialized = ''
  if (!e.message && !e.details && !e.hint && error && typeof error === 'object') {
    try {
      serialized = JSON.stringify(error)
    } catch {
      serialized = ''
    }
  }

  const message =
    e?.message ||
    e?.details ||
    e?.hint ||
    e?.statusText ||
    serialized ||
    (error instanceof Error && error.message) ||
    fallbackMessage

  return Object.assign(new Error(message), {
    code: e?.code,
    details: e?.details,
    hint: e?.hint,
    isSchemaCacheError: isSchemaCacheMismatch(error),
  })
}

// Coloana `sursa_comanda` vine dintr-o migrare aditivă. Până când migrarea e rulată pe un mediu,
// citirile și scrierile continuă fără ea (fallback), ca modulul să nu se blocheze.
let sursaColumnAvailable = true

function isMissingSursaColumn(error: unknown): boolean {
  if (!isSchemaCacheMismatch(error)) return false
  const e = extractErrorParts(error)
  const text = `${e.message ?? ''} ${e.details ?? ''} ${e.hint ?? ''}`.toLowerCase()
  return text.includes('sursa_comanda')
}

function buildSelectColumns(includeSursa: boolean): string {
  return `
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
      observatii,
      soi_butasi,
      cantitate_butasi,
      pret_unitar_lei,${includeSursa ? '\n      sursa_comanda,' : ''}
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
    `
}

async function runWithSursaFallback<T extends { error: unknown }>(
  run: (includeSursa: boolean) => PromiseLike<T>,
): Promise<T> {
  if (!sursaColumnAvailable) return run(false)
  const result = await run(true)
  if (result.error && isMissingSursaColumn(result.error)) {
    sursaColumnAvailable = false
    return run(false)
  }
  return result
}

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100
}

function assertStatus(status: string): VanzareButasiStatus {
  if (!VANZARE_BUTASI_STATUSES.includes(status as VanzareButasiStatus)) {
    throw new Error('Status invalid pentru comanda de butași')
  }

  return status as VanzareButasiStatus
}

function normalizeItems(items: VanzareButasiItemInput[]): NormalizedItemsResult {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Comanda are nevoie de cel puțin un produs.')
  }

  const normalized = items.map((item, index) => {
    const soi = item.soi?.trim()
    const cantitate = Number(item.cantitate)
    const pretUnitar = Number(item.pret_unitar)

    if (!soi) {
      throw new Error(`Soiul nu e bun la rândul ${index + 1}`)
    }

    if (!Number.isInteger(cantitate) || cantitate <= 0) {
      throw new Error(`Cantitatea nu e bună la rândul ${index + 1}`)
    }

    if (!Number.isFinite(pretUnitar) || pretUnitar <= 0) {
      throw new Error(`Prețul nu e bun la rândul ${index + 1}`)
    }

    return {
      soi,
      cantitate,
      pret_unitar: roundTo2(pretUnitar),
      subtotal: roundTo2(cantitate * pretUnitar),
    }
  })

  const totalLei = roundTo2(normalized.reduce((sum, item) => sum + item.subtotal, 0))
  const totalCantitate = normalized.reduce((sum, item) => sum + item.cantitate, 0)

  return { items: normalized, totalLei, totalCantitate }
}

function mapVanzareRow(row: RawVanzareButasiRow): VanzareButasi {
  return {
    ...row,
    status: assertStatus(row.status || 'noua'),
    sursa_comanda: isSursaComandaButasi(row.sursa_comanda) ? row.sursa_comanda : null,
    items: row.vanzari_butasi_items ?? [],
  }
}

async function getVanzareButasiById(id: string): Promise<VanzareButasi> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { data, error } = await runWithSursaFallback((includeSursa) =>
    supabase
      .from('vanzari_butasi')
      .select(buildSelectColumns(includeSursa))
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single(),
  )

  if (error) throw toReadableError(error, 'Nu am putut încărca comanda de butasi.')

  return mapVanzareRow(data as unknown as RawVanzareButasiRow)
}

export async function getVanzariButasi(): Promise<VanzareButasi[]> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { data, error } = await runWithSursaFallback((includeSursa) =>
    pePagini((de, pana) =>
      supabase
        .from('vanzari_butasi')
        .select(buildSelectColumns(includeSursa))
        .eq('tenant_id', tenantId)
        .order('data_comanda', { ascending: false })
        .order('id', { ascending: true })
        .range(de, pana),
    ),
  )

  if (error) throw toReadableError(error, 'Nu am putut încărca comenzile de butasi.')

  return (data ?? []).map((row) => mapVanzareRow(row as unknown as RawVanzareButasiRow))
}

export async function createVanzareButasi(input: CreateVanzareButasiInput): Promise<VanzareButasi> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const normalized = normalizeItems(input.items)
  const avansSuma = roundTo2(Number(input.avans_suma ?? 0))

  if (!Number.isFinite(avansSuma) || avansSuma < 0) {
    throw new Error('Avansul trebuie să fie un număr pozitiv.')
  }

  const status = assertStatus(input.status ?? 'noua')
  const firstItem = normalized.items[0]

  const insertPayload = {
    id_vanzare_butasi: '',
    tenant_id: tenantId,
    data: input.data_comanda,
    data_comanda: input.data_comanda,
    data_livrare_estimata: input.data_livrare_estimata || null,
    status,
    client_id: input.client_id || null,
    client_nume_manual: input.client_id ? null : input.client_nume_manual?.trim() || null,
    parcela_sursa_id: input.parcela_sursa_id || null,
    adresa_livrare: input.adresa_livrare?.trim() || null,
    observatii: input.observatii?.trim() || null,
    avans_suma: avansSuma,
    avans_data: input.avans_data || null,
    total_lei: normalized.totalLei,
    soi_butasi: firstItem?.soi ?? null,
    cantitate_butasi: normalized.totalCantitate,
    pret_unitar_lei: roundTo2(normalized.totalLei / normalized.totalCantitate),
  }
  const sursaComanda = isSursaComandaButasi(input.sursa_comanda) ? input.sursa_comanda : null
  const { data, error } = await runWithSursaFallback((includeSursa) =>
    cuMetoda(
      supabase
        .from('vanzari_butasi')
        .insert(includeSursa ? { ...insertPayload, sursa_comanda: sursaComanda } : insertPayload)
        .select('id')
        .single(),
      input.metoda,
    ),
  )

  if (error) {
    
    throw toReadableError(error, 'Nu am putut salva comanda de butasi.')
  }

  const comandaId = data.id
  const itemsPayload = normalized.items.map((item) => ({
    tenant_id: tenantId,
    comanda_id: comandaId,
    soi: item.soi,
    cantitate: item.cantitate,
    pret_unitar: item.pret_unitar,
    subtotal: item.subtotal,
  }))

  const { error: itemsError } = await supabase.from('vanzari_butasi_items').insert(itemsPayload)

  if (itemsError) {
    
    const { error: rollbackError } = await supabase
      .from('vanzari_butasi')
      .delete()
      .eq('id', comandaId)
      .eq('tenant_id', tenantId)
    if (rollbackError) {
      
    }
    throw toReadableError(itemsError, 'Nu am putut salva produsele comenzii de butasi.')
  }

  return getVanzareButasiById(comandaId)
}

export async function updateVanzareButasi(id: string, input: UpdateVanzareButasiInput): Promise<VanzareButasi> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { data: existing, error: existingError } = await supabase
    .from('vanzari_butasi')
    .select('id,status,total_lei,avans_suma,cantitate_butasi,tenant_id')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .single()

  if (existingError) throw toReadableError(existingError, 'Nu am putut încărca comanda pentru editare.')

  const currentStatus = assertStatus(existing.status)

  if (currentStatus === 'anulata' && Array.isArray(input.items)) {
    throw new Error('Produsele nu pot fi editate pentru comenzile anulate')
  }

  const status = input.status ? assertStatus(input.status) : currentStatus
  const hasItemsUpdate = Array.isArray(input.items)

  let computedTotal = Number(existing.total_lei)
  let computedCantitate = Number(existing.cantitate_butasi)
  let firstItemSoi: string | null = null
  let computedPretUnitar = computedCantitate > 0 ? roundTo2(computedTotal / computedCantitate) : 0
  let normalizedItems: NormalizedItemsResult | null = null

  if (hasItemsUpdate) {
    normalizedItems = normalizeItems(input.items as VanzareButasiItemInput[])
    computedTotal = normalizedItems.totalLei
    computedCantitate = normalizedItems.totalCantitate
    firstItemSoi = normalizedItems.items[0]?.soi ?? null
    computedPretUnitar = roundTo2(computedTotal / computedCantitate)
  }

  const avansSuma = input.avans_suma !== undefined ? roundTo2(Number(input.avans_suma)) : Number(existing.avans_suma)

  if (!Number.isFinite(avansSuma) || avansSuma < 0) {
    throw new Error('Avansul trebuie să fie un număr pozitiv.')
  }

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    status,
    total_lei: computedTotal,
    avans_suma: avansSuma,
  }

  if (input.data_comanda !== undefined) {
    payload.data = input.data_comanda
    payload.data_comanda = input.data_comanda
  }
  if (input.data_livrare_estimata !== undefined) payload.data_livrare_estimata = input.data_livrare_estimata || null
  if (input.client_id !== undefined) payload.client_id = input.client_id || null
  if (input.parcela_sursa_id !== undefined) payload.parcela_sursa_id = input.parcela_sursa_id || null
  if (input.adresa_livrare !== undefined) payload.adresa_livrare = input.adresa_livrare?.trim() || null
  if (input.observatii !== undefined) payload.observatii = input.observatii?.trim() || null
  if (input.avans_data !== undefined) payload.avans_data = input.avans_data || null
  const hasSursaUpdate = input.sursa_comanda !== undefined
  const sursaComanda = isSursaComandaButasi(input.sursa_comanda) ? input.sursa_comanda : null

  if (hasItemsUpdate) {
    payload.soi_butasi = firstItemSoi
    payload.cantitate_butasi = computedCantitate
    payload.pret_unitar_lei = computedPretUnitar
  }

  const { error: updateError } = await runWithSursaFallback((includeSursa) =>
    cuMetoda(
      supabase
        .from('vanzari_butasi')
        .update(includeSursa && hasSursaUpdate ? { ...payload, sursa_comanda: sursaComanda } : payload)
        .eq('id', id)
        .eq('tenant_id', tenantId),
      input.metoda,
    ),
  )

  if (updateError) throw toReadableError(updateError, 'Nu am putut actualiza comanda de butasi.')

  if (hasItemsUpdate && normalizedItems) {
    const { error: deleteError } = await supabase
      .from('vanzari_butasi_items')
      .delete()
      .eq('comanda_id', id)
      .eq('tenant_id', tenantId)

    if (deleteError) throw toReadableError(deleteError, 'Nu am putut actualiza liniile comenzii de butasi.')

    const itemRows = normalizedItems.items.map((item) => ({
      tenant_id: tenantId,
      comanda_id: id,
      soi: item.soi,
      cantitate: item.cantitate,
      pret_unitar: item.pret_unitar,
      subtotal: item.subtotal,
    }))

    const { error: insertError } = await supabase
      .from('vanzari_butasi_items')
      .insert(itemRows)

    if (insertError) throw toReadableError(insertError, 'Nu am putut salva liniile comenzii de butasi.')
  }

  return getVanzareButasiById(id)
}

export async function deleteVanzareButasi(id: string): Promise<void> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const { error } = await supabase
    .from('vanzari_butasi')
    .delete()
    .eq('id', id)
    .eq('tenant_id', tenantId)

  if (error) throw toReadableError(error, 'Nu am putut șterge comanda de butași.')
}

// ─── Încasările (promptul 37, §5) ──────────────────────────────────────────────

/** Comanda s-a schimbat între timp (altă fereastră a încasat-o): nimic nu s-a scris, nu se reîncearcă singur. */
export class ComandaSchimbataError extends Error {
  constructor() {
    super('Comanda s-a schimbat între timp, reîncarcă.')
    this.name = 'ComandaSchimbataError'
  }
}

export interface PlataButasi {
  id: string
  comanda_id: string
  suma_lei: number
  data: string
}

export interface AdaugaPlataButasiInput {
  /** Comanda așa cum o vede ecranul (`avans_suma` de acum: pe el se condiționează calea de rezervă). */
  comanda: Pick<VanzareButasi, 'id' | 'total_lei' | 'avans_suma' | 'status'>
  sumaLei: number
  dataIso: string
  /** Cheia plății: aceeași cât e deschis panoul (și la reîncercare). */
  plataId: string
  /** Cum s-a plătit, pentru jurnalul de încasări (antet, promptul 43). */
  metoda?: MetodaPlata | null
}

type RpcRezultat = { data: unknown; error: { code?: string; message?: string } | null }

const lipsesteRpc = (error: { code?: string } | null | undefined) => error?.code === 'PGRST202' || error?.code === '42883'
const lipsesteTabel = (error: { code?: string } | null | undefined) => error?.code === '42P01' || error?.code === 'PGRST205'

/**
 * Încasează o sumă la o comandă de material săditor.
 * - Cu migrarea `20261201100000_incasari_butasi.sql`: RPC-ul `adauga_plata_butasi` (atomic, idempotent pe cheie,
 *   cu istoricul plăților).
 * - Fără ea (`PGRST202`): scrie direct `avans_suma = vechi + suma` și `avans_data`, **doar dacă** `avans_suma` e încă
 *   cel văzut pe ecran. Dacă nu s-a actualizat niciun rând, aruncă `ComandaSchimbataError` și nu reîncearcă.
 */
export async function adaugaPlataButasi(input: AdaugaPlataButasiInput): Promise<{ cuIstoric: boolean }> {
  const suma = Math.round((Number(input.sumaLei) || 0) * 100) / 100
  if (!(suma > 0)) throw new Error('Suma primită trebuie să fie mai mare decât 0.')
  const supabase = getSupabase()

  const rpc = supabase.rpc as unknown as (fn: string, args: Record<string, unknown>) => Promise<RpcRezultat>
  const { error } = await cuMetoda(
    rpc.call(supabase, 'adauga_plata_butasi', {
      p_comanda_id: input.comanda.id,
      p_suma_lei: suma,
      p_data: input.dataIso,
      p_plata_id: input.plataId,
    }),
    input.metoda,
  )
  if (!error) return { cuIstoric: true }
  if (!lipsesteRpc(error)) throw toReadableError(error, 'Nu am putut nota încasarea.')

  // Calea de rezervă, fără migrare.
  const vechi = Math.round(Number(input.comanda.avans_suma || 0) * 100) / 100
  const total = Math.round(Number(input.comanda.total_lei || 0) * 100) / 100
  if (input.comanda.status === 'anulata') throw new Error('Comanda e anulată.')
  if (suma > Math.max(0, total - vechi) + 0.001) throw new Error('Suma depășește restul de plată.')
  const tenantId = await getTenantId(supabase)
  const { data, error: updateError } = await supabase
    .from('vanzari_butasi')
    .update({ avans_suma: Math.round((vechi + suma) * 100) / 100, avans_data: input.dataIso })
    .eq('id', input.comanda.id)
    .eq('tenant_id', tenantId)
    .eq('avans_suma', vechi)
    .select('id')
  if (updateError) throw toReadableError(updateError, 'Nu am putut nota încasarea.')
  if (!data || data.length === 0) throw new ComandaSchimbataError()
  return { cuIstoric: false }
}

/** Plățile comenzilor de material săditor (doar proprietarul; fără migrare: listă goală). */
export async function getPlatiButasi(): Promise<PlataButasi[]> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const from = supabase.from as unknown as (tabel: string) => {
    select: (coloane: string) => { eq: (col: string, val: string) => { order: (col: string, opt: { ascending: boolean }) => Promise<RpcRezultat> } }
  }
  const { data, error } = await from
    .call(supabase, 'vanzari_butasi_plati')
    .select('id, comanda_id, suma_lei, data')
    .eq('tenant_id', tenantId)
    .order('data', { ascending: true })
  if (error) {
    if (lipsesteTabel(error)) return []
    throw toReadableError(error, 'Nu am putut încărca încasările.')
  }
  return ((data ?? []) as Array<{ id: string; comanda_id: string; suma_lei: number | string; data: string }>).map((rand) => ({
    id: rand.id,
    comanda_id: rand.comanda_id,
    suma_lei: Number(rand.suma_lei) || 0,
    data: String(rand.data).slice(0, 10),
  }))
}
