import { getSupabase } from '../client'
import { getTenantId } from '@/lib/tenant/get-tenant'
import { esteIdulExistent } from '@/lib/supabase/idempotency'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any

export const CATEGORII_PRODUSE = ['fruct', 'leguma', 'procesat', 'altele'] as const
export const UNITATI_VANZARE = ['kg', 'kilogram', 'buc', 'ladă', 'casoletă', 'palet', 'cutie', 'borcan', 'pachet', 'pungă', 'sticlă'] as const

export type CategorieProdus = (typeof CATEGORII_PRODUSE)[number]
export type UnitateVanzare = (typeof UNITATI_VANZARE)[number]

export interface Produs {
  id: string
  tenant_id: string
  nume: string
  descriere: string | null
  categorie: CategorieProdus
  unitate_vanzare: string
  gramaj_per_unitate: number | null
  approximate_weight: string | null
  association_category: string | null
  pret_unitar: number | null
  moneda: string
  poza_1_url: string | null
  poza_2_url: string | null
  status: 'activ' | 'inactiv'
  created_at: string
  updated_at: string
}

export interface CreateProdusInput {
  nume: string
  descriere?: string | null
  categorie?: CategorieProdus
  unitate_vanzare?: string
  gramaj_per_unitate?: number | null
  approximate_weight?: string | null
  association_category?: string | null
  pret_unitar?: number | null
  poza_1_url?: string | null
  poza_2_url?: string | null
  status?: 'activ' | 'inactiv'
}

export interface UpdateProdusInput {
  nume?: string
  descriere?: string | null
  categorie?: CategorieProdus
  unitate_vanzare?: string
  gramaj_per_unitate?: number | null
  approximate_weight?: string | null
  association_category?: string | null
  pret_unitar?: number | null
  poza_1_url?: string | null
  poza_2_url?: string | null
  status?: 'activ' | 'inactiv'
}

/**
 * Baza refuză produsul fără Actele fermei (`enforce_produse_requires_legal_docs`): înainte de migrarea
 * `20270101100000` la orice produs activ, după ea doar la cel listat în asociație.
 */
export class ActeLipsaError extends Error {
  constructor() {
    super('Produsul se poate activa după ce completezi Actele fermei (Setări › Actele fermei). Până atunci îl poți salva inactiv; comenzile merg și așa.')
    this.name = 'ActeLipsaError'
  }
}

function mapProductMutationError(error: unknown): Error {
  const message =
    typeof error === 'object' && error && 'message' in error && typeof error.message === 'string'
      ? error.message
      : 'Operațiunea pe produs a eșuat.'

  // Începutul mesajului din `enforce_produse_requires_legal_docs`, fără numele platformei: merge cu mesajul vechi și cu
  // cel din migrarea 20261128100000_mesaje_fara_nume_vechi.sql.
  if (message.includes('Completează documentele legale înainte de publicarea produselor')) {
    return new ActeLipsaError()
  }

  return error instanceof Error ? error : new Error(message)
}

const SELECT_COLS =
  'id,tenant_id,nume,descriere,categorie,unitate_vanzare,gramaj_per_unitate,approximate_weight,association_category,pret_unitar,moneda,poza_1_url,poza_2_url,status,created_at,updated_at'

export async function getProduse(): Promise<Produs[]> {
  const supabase = getSupabase() as AnySupabase
  const tenantId = await getTenantId(supabase)

  const { data, error } = await supabase
    .from('produse')
    .select(SELECT_COLS)
    .eq('tenant_id', tenantId)
    .order('nume', { ascending: true })

  if (error) throw error
  return (data ?? []) as Produs[]
}

export async function getProduseActiv(): Promise<Produs[]> {
  const supabase = getSupabase() as AnySupabase
  const tenantId = await getTenantId(supabase)

  const { data, error } = await supabase
    .from('produse')
    .select(SELECT_COLS)
    .eq('tenant_id', tenantId)
    .eq('status', 'activ')
    .order('nume', { ascending: true })

  if (error) throw error
  return (data ?? []) as Produs[]
}

/**
 * Produs nou cât actele fermei lipsesc: se salvează inactiv, în loc să se piardă ce s-a scris (promptul 53). Cine
 * cheamă se uită la `status` din răspuns ca să spună asta omului.
 */
export async function createProdusSauInactiv(input: CreateProdusInput & { id?: string }): Promise<Produs> {
  try {
    return await createProdus(input)
  } catch (error) {
    if (!(error instanceof ActeLipsaError)) throw error
    return createProdus({ ...input, status: 'inactiv' })
  }
}

/** `input.id` = cheia formularului (aceeași la reîncercare): fără produs dublu după un răspuns pierdut. */
export async function createProdus(input: CreateProdusInput & { id?: string }): Promise<Produs> {
  const supabase = getSupabase() as AnySupabase
  const tenantId = await getTenantId(supabase)

  const { data, error } = await supabase
    .from('produse')
    .insert({
      ...(input.id ? { id: input.id } : {}),
      tenant_id: tenantId,
      nume: input.nume,
      descriere: input.descriere ?? null,
      categorie: input.categorie ?? 'fruct',
      unitate_vanzare: input.unitate_vanzare ?? 'kg',
      gramaj_per_unitate: input.gramaj_per_unitate ?? null,
      approximate_weight: input.approximate_weight ?? null,
      association_category: input.association_category ?? null,
      pret_unitar: input.pret_unitar ?? null,
      poza_1_url: input.poza_1_url ?? null,
      poza_2_url: input.poza_2_url ?? null,
      status: input.status ?? 'activ',
    })
    .select(SELECT_COLS)
    .single()

  if (input.id && esteIdulExistent(error)) {
    const { data: existent } = await supabase.from('produse').select(SELECT_COLS).eq('tenant_id', tenantId).eq('id', input.id).maybeSingle()
    if (existent) return existent as Produs
  }
  if (error) throw mapProductMutationError(error)
  return data as Produs
}

export async function updateProdus(id: string, input: UpdateProdusInput): Promise<Produs> {
  const supabase = getSupabase() as AnySupabase
  const tenantId = await getTenantId(supabase)

  const { data, error } = await supabase
    .from('produse')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .select(SELECT_COLS)
    .single()

  if (error) throw mapProductMutationError(error)
  return data as Produs
}

export async function deleteProdus(id: string): Promise<void> {
  const supabase = getSupabase() as AnySupabase
  const tenantId = await getTenantId(supabase)

  const { error } = await supabase
    .from('produse')
    .delete()
    .eq('id', id)
    .eq('tenant_id', tenantId)

  if (error) throw error
}

/**
 * În câte comenzi și vânzări apare produsul (`comenzi.produs_id`, `vanzari.produs_id`, chei `ON DELETE SET NULL`).
 * Ecranul Produse nu lasă ștergerea unui produs folosit: ar rămâne istoric fără produs.
 */
export async function getUtilizareProdus(id: string): Promise<{ comenzi: number; vanzari: number }> {
  const supabase = getSupabase() as AnySupabase
  const tenantId = await getTenantId(supabase)

  const [comenzi, vanzari] = await Promise.all([
    supabase.from('comenzi').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('produs_id', id),
    supabase.from('vanzari').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('produs_id', id),
  ])
  if (comenzi.error) throw comenzi.error
  if (vanzari.error) throw vanzari.error
  return { comenzi: comenzi.count ?? 0, vanzari: vanzari.count ?? 0 }
}

/** Resize image on canvas to maxWidth (default 800) and return a JPEG Blob */
async function resizeImage(file: File, maxWidth = 800): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const scale = img.width > maxWidth ? maxWidth / img.width : 1
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      const ctx = canvas.getContext('2d')
      if (!ctx) { reject(new Error('Canvas context unavailable')); return }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else reject(new Error('Canvas toBlob failed'))
        },
        'image/jpeg',
        0.85,
      )
    }
    img.onerror = reject
    img.src = url
  })
}

/**
 * Upload a product photo to Storage.
 * Path: {tenantId}/{produsId}/{slot}.jpg  (slot = 1 or 2)
 * Returns the public URL.
 */
export async function uploadProdusPhoto(
  produsId: string,
  slot: 1 | 2,
  file: File,
): Promise<string> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)

  const blob = await resizeImage(file)
  const path = `${tenantId}/${produsId}/${slot}.jpg`

  const { error } = await supabase.storage
    .from('produse-photos')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true })

  if (error) throw error

  const { data } = supabase.storage.from('produse-photos').getPublicUrl(path)
  // Bust cache by appending a timestamp query param
  return `${data.publicUrl}?t=${Date.now()}`
}

export async function deleteProdusPhoto(produsId: string, slot: 1 | 2): Promise<void> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const path = `${tenantId}/${produsId}/${slot}.jpg`

  const { error } = await supabase.storage.from('produse-photos').remove([path])
  if (error) throw error
}
