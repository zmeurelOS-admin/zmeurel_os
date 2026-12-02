/**
 * Cheltuielile recurente (promptul 38-financiar, §3): regula în `cheltuieli_recurente`, lunile ca rânduri obișnuite în
 * `cheltuieli_diverse` (`is_auto_generated`, `regula_recurenta_id`, cheia derivată din regulă și lună).
 *
 * Doar proprietarul (RLS pe tabelul nou, ca la citirea cheltuielilor). Fără migrarea `20261202120000`,
 * `getRecurente` întoarce `disponibil: false` și butonul nu apare. Calculele sunt în `src/lib/cheltuieli/recurente.ts`.
 */
import { getSupabase } from '../client'
import {
  luniDeGenerat,
  modificareRegula,
  normalizeazaLuni,
  stergereRegula,
  type LunaDeScris,
  type ModificareRegula,
  type ModRecurenta,
  type RandRecurent,
  type RegulaRecurenta,
} from '@/lib/cheltuieli/recurente'
import { resolveCheltuialaCategorie } from '@/lib/financial/categories'
import { getFinancialMutationError } from '@/lib/financial/save-errors'
import { resolveFinancialWriteContext } from '@/lib/financial/write-context'
import { isMissingTableError } from '@/lib/notifications/preferinte'
import { isMissingColumnError } from '@/lib/schema-features'
import { generateBusinessId } from '@/lib/supabase/business-ids'
import { getTenantId } from '@/lib/tenant/get-tenant'

type DbError = { code?: string; message?: string; details?: string; hint?: string } | null
type Result = { data: unknown; error: DbError }
type LooseQuery = PromiseLike<Result> & {
  select: (columns: string) => LooseQuery
  eq: (column: string, value: unknown) => LooseQuery
  in: (column: string, values: readonly unknown[]) => LooseQuery
  not: (column: string, operator: string, value: unknown) => LooseQuery
  order: (column: string, options?: { ascending?: boolean }) => LooseQuery
}
type LooseTable = {
  select: (columns: string) => LooseQuery
  insert: (rows: unknown) => LooseQuery
  update: (values: unknown) => LooseQuery
  upsert: (rows: unknown, options?: { onConflict?: string; ignoreDuplicates?: boolean }) => LooseQuery
  delete: () => LooseQuery
}
type Db = ReturnType<typeof getSupabase>

const table = (db: Db, name: string) => (db as unknown as { from: (name: string) => LooseTable }).from(name)
const lipsa = (error: DbError) => Boolean(error && (isMissingTableError(error) || isMissingColumnError(error)))

const eroare = (error: NonNullable<DbError>, operation: 'select' | 'insert' | 'update' | 'delete', fallbackMessage: string) =>
  getFinancialMutationError(error, { fallbackMessage, module: 'cheltuieli', operation, tableOrRpc: 'public.cheltuieli_recurente' })

const REGULA_SELECT = 'id,categorie,descriere,furnizor,an,mod,valori_luni,suma_anuala'
const RAND_SELECT = 'id,client_sync_id,data,categorie,descriere,furnizor,suma_lei,regula_recurenta_id'

export interface Recurente {
  disponibil: boolean
  reguli: RegulaRecurenta[]
  /** Cheltuielile generate (doar cele încă legate de o regulă). */
  randuri: RandRecurent[]
}

function regulaDinRand(row: Record<string, unknown>): RegulaRecurenta {
  return {
    id: String(row.id),
    categorie: String(row.categorie ?? ''),
    descriere: String(row.descriere ?? ''),
    furnizor: (row.furnizor as string | null) ?? null,
    an: Number(row.an),
    mod: row.mod === 'anual' ? 'anual' : 'lunar',
    valori_luni: normalizeazaLuni(Array.isArray(row.valori_luni) ? row.valori_luni : []),
    suma_anuala: row.suma_anuala === null || row.suma_anuala === undefined ? null : Number(row.suma_anuala),
  }
}

export async function getRecurente(): Promise<Recurente> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const [reguli, randuri] = await Promise.all([
    table(supabase, 'cheltuieli_recurente').select(REGULA_SELECT).eq('tenant_id', tenantId).order('an', { ascending: false }),
    table(supabase, 'cheltuieli_diverse')
      .select(RAND_SELECT)
      .eq('tenant_id', tenantId)
      .not('regula_recurenta_id', 'is', null),
  ])
  if (lipsa(reguli.error) || lipsa(randuri.error)) return { disponibil: false, reguli: [], randuri: [] }
  if (reguli.error) throw eroare(reguli.error, 'select', 'Cheltuielile recurente nu s-au încărcat.')
  if (randuri.error) throw eroare(randuri.error, 'select', 'Cheltuielile recurente nu s-au încărcat.')
  return {
    disponibil: true,
    reguli: ((reguli.data ?? []) as Record<string, unknown>[]).map(regulaDinRand),
    randuri: ((randuri.data ?? []) as Record<string, unknown>[]).map((row) => ({
      id: String(row.id),
      client_sync_id: (row.client_sync_id as string | null) ?? null,
      data: String(row.data ?? ''),
      categorie: (row.categorie as string | null) ?? null,
      descriere: (row.descriere as string | null) ?? null,
      furnizor: (row.furnizor as string | null) ?? null,
      suma_lei: row.suma_lei === null || row.suma_lei === undefined ? null : Number(row.suma_lei),
      regula_recurenta_id: (row.regula_recurenta_id as string | null) ?? null,
    })),
  }
}

export interface RegulaDeSalvat {
  categorie: string
  descriere: string
  furnizor: string | null
  an: number
  mod: ModRecurenta
  valori_luni: number[]
  suma_anuala: number | null
}

function campuriRegula(input: RegulaDeSalvat) {
  return {
    categorie: resolveCheltuialaCategorie(input.categorie),
    descriere: input.descriere.trim(),
    furnizor: input.furnizor?.trim() || null,
    an: input.an,
    mod: input.mod,
    valori_luni: normalizeazaLuni(input.valori_luni),
    suma_anuala: input.mod === 'anual' ? input.suma_anuala : null,
  }
}

async function scrieLuni(db: Db, ctx: { tenantId: string; userId: string }, regulaId: string, luni: readonly LunaDeScris[]) {
  if (luni.length === 0) return
  const randuri = await Promise.all(
    luni.map(async (luna) => ({
      tenant_id: ctx.tenantId,
      id_cheltuiala: await generateBusinessId(db, 'CH'),
      client_sync_id: luna.client_sync_id,
      data: luna.data,
      categorie: luna.categorie,
      descriere: luna.descriere || null,
      furnizor: luna.furnizor,
      suma_lei: luna.suma_lei,
      sync_status: 'synced',
      is_auto_generated: true,
      regula_recurenta_id: regulaId,
      created_by: ctx.userId,
      updated_by: ctx.userId,
    })),
  )
  // `ignoreDuplicates`: o lună deja scrisă (reîncercare, al doilea „Salvează”) nu se dublează și nu se suprascrie.
  const { error } = await table(db, 'cheltuieli_diverse').upsert(randuri, { onConflict: 'client_sync_id', ignoreDuplicates: true })
  if (error) throw eroare(error, 'insert', 'Lunile nu s-au salvat.')
}

/**
 * Regula nouă și lunile ei. `id` = cheia formularului (`form.clientSyncId`): „Salvează” apăsat din nou (sau după o
 * eroare) găsește regula și lunile deja scrise.
 */
export async function creeazaRegula(id: string, input: RegulaDeSalvat): Promise<RegulaRecurenta> {
  const db = getSupabase()
  const ctx = await resolveFinancialWriteContext(db, 'cheltuieli')
  const campuri = campuriRegula(input)
  const { error } = await table(db, 'cheltuieli_recurente').upsert(
    { id, client_sync_id: id, tenant_id: ctx.tenantId, created_by: ctx.userId, ...campuri },
    { onConflict: 'id', ignoreDuplicates: true },
  )
  if (error) throw eroare(error, 'insert', 'Cheltuiala recurentă nu s-a salvat.')
  const regula: RegulaRecurenta = { id, ...campuri }
  await scrieLuni(db, ctx, id, luniDeGenerat(regula))
  return regula
}

/** Modifică regula: lunile neatinse primesc valorile noi, cele modificate de mână rămân. */
export async function modificaRegula(
  vechea: RegulaRecurenta,
  input: RegulaDeSalvat,
  randuri: readonly RandRecurent[],
): Promise<ModificareRegula> {
  const db = getSupabase()
  const ctx = await resolveFinancialWriteContext(db, 'cheltuieli')
  const campuri = campuriRegula(input)
  const noua: RegulaRecurenta = { id: vechea.id, ...campuri }
  const plan = modificareRegula(vechea, noua, randuri)

  const { error } = await table(db, 'cheltuieli_recurente').update(campuri).eq('id', vechea.id).eq('tenant_id', ctx.tenantId)
  if (error) throw eroare(error, 'update', 'Cheltuiala recurentă nu s-a salvat.')

  for (const luna of plan.actualizeaza) {
    const { error: eroareLuna } = await table(db, 'cheltuieli_diverse')
      .update({
        data: luna.data,
        categorie: luna.categorie,
        descriere: luna.descriere || null,
        furnizor: luna.furnizor,
        suma_lei: luna.suma_lei,
        updated_by: ctx.userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', luna.id)
      .eq('tenant_id', ctx.tenantId)
    if (eroareLuna) throw eroare(eroareLuna, 'update', 'Lunile nu s-au actualizat.')
  }
  if (plan.sterge.length > 0) {
    const { error: eroareStergere } = await table(db, 'cheltuieli_diverse').delete().eq('tenant_id', ctx.tenantId).in('id', plan.sterge)
    if (eroareStergere) throw eroare(eroareStergere, 'delete', 'Lunile nu s-au actualizat.')
  }
  await scrieLuni(db, ctx, vechea.id, plan.creeaza)
  return plan
}

/** Șterge regula; cu `cuLunile`, și lunile generate încă neatinse (cele modificate de mână rămân). */
export async function stergeRegula(regula: RegulaRecurenta, randuri: readonly RandRecurent[], cuLunile: boolean): Promise<void> {
  const db = getSupabase()
  const ctx = await resolveFinancialWriteContext(db, 'cheltuieli')
  const { sterge } = stergereRegula(regula, randuri)
  if (cuLunile && sterge.length > 0) {
    const { error } = await table(db, 'cheltuieli_diverse').delete().eq('tenant_id', ctx.tenantId).in('id', sterge)
    if (error) throw eroare(error, 'delete', 'Lunile nu s-au șters.')
  }
  // Lunile rămase pierd legătura (`on delete set null`) și devin cheltuieli obișnuite.
  const { error } = await table(db, 'cheltuieli_recurente').delete().eq('id', regula.id).eq('tenant_id', ctx.tenantId)
  if (error) throw eroare(error, 'delete', 'Cheltuiala recurentă nu s-a șters.')
}
