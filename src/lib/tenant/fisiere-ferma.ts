/**
 * Fișierele unei ferme din Storage (promptul 54, §1): singurul loc care știe în ce bucketuri stau, cu ce formă de drum,
 * și care le listează și le șterge. Îl folosesc curățarea demo-urilor, „Șterge contul” și „Golește ferma”.
 *
 * Un drum se verifică de două ori (la listare și chiar înainte de ștergere): id de fermă valid, prefixul exact al fermei
 * cu `/`, fără segmente goale, `.` sau `..`. Un singur drum greșit oprește tot lotul. `association-config` nu e pe fermă.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

import { BONURI_BUCKET } from '@/lib/bonuri/bucket'
import type { Database } from '@/types/supabase'

import { esteTenantIdValid } from './demo-cleanup'

type Admin = SupabaseClient<Database>

/** `radacina` e folderul din fața fermei: la pozele producătorilor ferma e al doilea segment. */
export const BUCKETURI_FERMA = [
  { bucket: BONURI_BUCKET, radacina: '' },
  { bucket: 'legal-docs', radacina: '' },
  { bucket: 'analize', radacina: '' },
  { bucket: 'capcane', radacina: '' },
  { bucket: 'produse-photos', radacina: '' },
  { bucket: 'producer-logos', radacina: 'producers/' },
  { bucket: 'producer-photos', radacina: 'producers/' },
] as const

export type BucketFerma = (typeof BUCKETURI_FERMA)[number]['bucket']
export type FisierFerma = { bucket: BucketFerma; path: string; creatLa: string | null }
export type NumarPeBucket = Partial<Record<BucketFerma, number>>

const PAGINA_FISIERE = 1000
const LOT_STERGERE_FISIERE = 100
const ADANCIME_MAXIMA = 4

function prefixulFermei(bucket: BucketFerma, tenantId: string): string | null {
  if (!esteTenantIdValid(tenantId)) return null
  const gasit = BUCKETURI_FERMA.find((b) => b.bucket === bucket)
  return gasit ? `${gasit.radacina}${tenantId}` : null
}

/** Un drum se poate șterge doar dacă e strict sub folderul fermei din bucketul lui. */
export function esteCaleAFermei(bucket: BucketFerma, tenantId: string, path: string): boolean {
  const prefix = prefixulFermei(bucket, tenantId)
  if (!prefix || typeof path !== 'string' || path.length <= prefix.length + 1) return false
  if (!path.startsWith(`${prefix}/`)) return false
  return !path.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')
}

/** Toate fișierele fermei dintr-un bucket. Un `tenant_id` invalid = nimic. Aruncă la eroare sau la un drum străin. */
export async function listeazaBucket(admin: Admin, tenantId: string, bucket: BucketFerma): Promise<FisierFerma[]> {
  const radacina = prefixulFermei(bucket, tenantId)
  if (!radacina) return []
  const storage = admin.storage.from(bucket)
  const fisiere: FisierFerma[] = []

  async function parcurge(prefix: string, adancime: number): Promise<void> {
    if (adancime > ADANCIME_MAXIMA) throw new Error(`Prea multe foldere în ${bucket}: ${prefix}`)
    for (let offset = 0; ; offset += PAGINA_FISIERE) {
      const { data, error } = await storage.list(prefix, { limit: PAGINA_FISIERE, offset })
      if (error) throw error
      const entries = data ?? []
      for (const entry of entries) {
        if (!entry?.name) continue
        const path = `${prefix}/${entry.name}`
        // Un dosar apare fără `id`; un fișier are `id`.
        if (entry.id === null || entry.id === undefined) await parcurge(path, adancime + 1)
        else {
          if (!esteCaleAFermei(bucket, tenantId, path)) throw new Error(`Drum în afara fermei (${bucket}): ${path}`)
          fisiere.push({ bucket, path, creatLa: (entry as { created_at?: string | null }).created_at ?? null })
        }
      }
      if (entries.length < PAGINA_FISIERE) break
    }
  }

  await parcurge(radacina, 1)
  return fisiere
}

/** Fișierele fermei din toate bucketurile (sau din cele cerute), listate în paralel. */
export async function listeazaFisiereFerma(
  admin: Admin,
  tenantId: string,
  bucketuri: readonly BucketFerma[] = BUCKETURI_FERMA.map((b) => b.bucket),
): Promise<FisierFerma[]> {
  const pe = await Promise.all(bucketuri.map((bucket) => listeazaBucket(admin, tenantId, bucket)))
  return pe.flat()
}

export function numaraPeBucket(fisiere: readonly FisierFerma[]): NumarPeBucket {
  const numar: NumarPeBucket = {}
  for (const f of fisiere) numar[f.bucket] = (numar[f.bucket] ?? 0) + 1
  return numar
}

/**
 * Șterge fișierele date (ale aceleiași ferme) și verifică apoi că au dispărut. `sterse` primește, pe bucket, ce s-a
 * șters, și când un alt bucket dă eroare. Aruncă prima eroare, după ce celelalte bucketuri au terminat.
 */
export async function stergeFisiere(
  admin: Admin,
  tenantId: string,
  fisiere: readonly FisierFerma[],
  sterse: NumarPeBucket = {},
): Promise<NumarPeBucket> {
  for (const f of fisiere) {
    if (!esteCaleAFermei(f.bucket, tenantId, f.path)) throw new Error(`Drum în afara fermei (${f.bucket}): ${f.path}`)
  }
  const rezultate = await Promise.allSettled(
    BUCKETURI_FERMA.map(async ({ bucket }) => {
      const paths = fisiere.filter((f) => f.bucket === bucket).map((f) => f.path)
      if (paths.length === 0) return
      for (let i = 0; i < paths.length; i += LOT_STERGERE_FISIERE) {
        const lot = paths.slice(i, i + LOT_STERGERE_FISIERE)
        const { error } = await admin.storage.from(bucket).remove(lot)
        if (error) throw error
      }
      const cerute = new Set(paths)
      const ramase = (await listeazaBucket(admin, tenantId, bucket)).filter((f) => cerute.has(f.path))
      sterse[bucket] = (sterse[bucket] ?? 0) + paths.length - ramase.length
      if (ramase.length > 0) throw new Error(`Au rămas ${ramase.length} fișiere în ${bucket} după ștergere`)
    }),
  )
  const picat = rezultate.find((r): r is PromiseRejectedResult => r.status === 'rejected')
  if (picat) throw picat.reason
  return sterse
}
