/**
 * Citirea unui tabel întreg pe pagini de câte 1.000 de rânduri, ca o fermă cu multe rânduri să nu piardă nimic la
 * limita PostgREST (Raportul anual, Registrul de încasări și plăți). Fără client propriu: merge și pe server, și în
 * browser.
 */
type Rezultat = { data: unknown[] | null; error: { message?: string; code?: string } | null }
type Interogare = PromiseLike<Rezultat> & {
  range: (de: number, pana: number) => Interogare
  order: (coloana: string, optiuni?: { ascending?: boolean }) => Interogare
  eq: (coloana: string, valoare: string) => Interogare
}
export type ClientCitire = { from: (tabel: string) => { select: (coloane: string) => Interogare } }

const PAGINA = 1000
/** Plasă de siguranță (500.000 de rânduri pe tabel): la atingere, raportul dă eroare, nu sume trunchiate. */
const MAX_PAGINI = 500

export class EroareCitire extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message)
  }
}

/** `tenantId`: doar rândurile fermei, peste RLS (util unui superadmin care vede și alte ferme). */
export async function toateRandurile<T>(client: ClientCitire, tabel: string, coloane: string, tenantId?: string): Promise<T[]> {
  const randuri: T[] = []
  for (let pagina = 0; ; pagina += 1) {
    if (pagina >= MAX_PAGINI) {
      throw new Error(`Prea multe rânduri în ${tabel} pentru raport (peste ${MAX_PAGINI * PAGINA}).`)
    }
    const baza = client.from(tabel).select(coloane)
    const { data, error } = await (tenantId ? baza.eq('tenant_id', tenantId) : baza)
      .order('id', { ascending: true })
      .range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1)
    if (error) throw new EroareCitire(error.message || `Nu s-a putut citi ${tabel}.`, error.code)
    const bucata = (data ?? []) as T[]
    randuri.push(...bucata)
    if (bucata.length < PAGINA) return randuri
  }
}
