/**
 * Citirea unei liste întregi, pe pagini. Supabase întoarce implicit cel mult 1.000 de rânduri pe cerere (`max-rows`), fără
 * eroare: o listă tăiată înseamnă totaluri greșite. Orice listă din care se face un total, un raport, un export, un
 * stoc sau o notificare trece prin `pePagini` (interogarea are deja client și filtre) ori `toateRandurile` (tabel întreg).
 *
 * Ordinea trebuie să fie stabilă: ultima coloană din `order` e unică (`id`), altfel un rând poate sări dintr-o pagină în
 * alta. Fără client propriu: merge și pe server, și în browser.
 */
const PAGINA = 1000
/**
 * De la câte rânduri în sus se mai cere o pagină. Sub `PAGINA`, ca o limită a serverului mai mică decât 1.000 să nu taie
 * lista: o pagină scurtă e ultima doar dacă e mult sub ce poate întoarce serverul.
 */
export const PAGINA_POATE_FI_PLINA = 500
/** Plasă de siguranță (500.000 de rânduri): la atingere, eroare, nu sume trunchiate. */
const MAX_PAGINI = 500

/** Fără rândurile venite de două ori (un rând nou, scris între două pagini, le împinge pe celelalte). */
function faraDubluri<T>(randuri: T[]): T[] {
  const vazute = new Set<unknown>()
  return randuri.filter((rand) => {
    const id = (rand as { id?: unknown } | null)?.id
    if (id === undefined || id === null) return true
    if (vazute.has(id)) return false
    vazute.add(id)
    return true
  })
}

/**
 * Toate paginile unei interogări, cu forma obișnuită a răspunsului (`{ data, error }`):
 * `pePagini((de, pana) => supabase.from('recoltari').select('…').order('data').order('id').range(de, pana))`.
 * La eroare pe orice pagină întoarce eroarea, niciodată o listă pe jumătate.
 */
export async function pePagini<T, E = { message?: string; code?: string }>(
  pagina: (de: number, pana: number) => PromiseLike<{ data: T[] | null; error: E | null }>,
): Promise<{ data: T[]; error: null } | { data: null; error: E }> {
  const randuri: T[] = []
  let de = 0
  for (let cereri = 0; cereri < MAX_PAGINI; cereri += 1) {
    const { data, error } = await pagina(de, de + PAGINA - 1)
    if (error) return { data: null, error }
    const bucata = data ?? []
    for (const rand of bucata) randuri.push(rand)
    if (bucata.length < PAGINA_POATE_FI_PLINA) return { data: cereri === 0 ? randuri : faraDubluri(randuri), error: null }
    de += bucata.length
  }
  throw new Error(`Prea multe rânduri de citit (peste ${MAX_PAGINI} de pagini).`)
}

type Rezultat = { data: unknown[] | null; error: { message?: string; code?: string } | null }
type Interogare = PromiseLike<Rezultat> & {
  range: (de: number, pana: number) => Interogare
  order: (coloana: string, optiuni?: { ascending?: boolean }) => Interogare
  eq: (coloana: string, valoare: string) => Interogare
}
export type ClientCitire = { from: (tabel: string) => { select: (coloane: string) => Interogare } }

export class EroareCitire extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message)
  }
}

/** Un tabel întreg, după `id`. `tenantId`: doar rândurile fermei, peste RLS (util unui superadmin care vede și alte ferme). */
export async function toateRandurile<T>(client: ClientCitire, tabel: string, coloane: string, tenantId?: string): Promise<T[]> {
  const { data, error } = await pePagini((de, pana) => {
    const baza = client.from(tabel).select(coloane)
    return (tenantId ? baza.eq('tenant_id', tenantId) : baza).order('id', { ascending: true }).range(de, pana)
  })
  if (error) throw new EroareCitire(error.message || `Nu s-a putut citi ${tabel}.`, error.code)
  return (data ?? []) as T[]
}

/** `pePagini` care aruncă la eroare (cronurile și Rapoartele: mai bine o eroare decât cifre pe jumătate). */
export async function citesteTot<T>(pagina: (de: number, pana: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const { data, error } = await pePagini<T, unknown>(pagina)
  if (error) throw error
  return data ?? []
}

type ApelLista<T, E> = PromiseLike<{ data: T[] | null; error: E | null }> & {
  order: (coloana: string, optiuni: { ascending: boolean }) => ApelLista<T, E>
  range: (de: number, pana: number) => ApelLista<T, E>
}

/**
 * La fel, pentru o funcție SQL care întoarce o listă (limita de rânduri se aplică și acolo). Prima cerere e cea simplă;
 * abia o listă care poate fi tăiată se citește din nou pe pagini, în `ordine` (cu o coloană unică la urmă).
 */
export async function rpcPePagini<T, E = { message?: string; code?: string }>(
  apel: () => PromiseLike<{ data: unknown; error: E | null }>,
  ordine: ReadonlyArray<readonly [coloana: string, crescator: boolean]>,
): Promise<{ data: unknown; error: E | null }> {
  const primul = await apel()
  if (primul.error || !Array.isArray(primul.data) || primul.data.length < PAGINA_POATE_FI_PLINA) return primul
  return pePagini<T, E>((de, pana) =>
    ordine.reduce((q, [coloana, ascending]) => q.order(coloana, { ascending }), apel() as ApelLista<T, E>).range(de, pana),
  )
}

/** Tabelul nu există încă în bază (migrare neaplicată), spre deosebire de o citire care a picat. */
export function esteTabelLipsa(eroare: unknown): boolean {
  const cod = (eroare as { code?: string } | null)?.code
  return cod === 'PGRST205' || cod === '42P01'
}
