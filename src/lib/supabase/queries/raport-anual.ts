/**
 * Datele raportului anual (promptul 38-financiar, §4), citite pe server cu sesiunea utilizatorului (RLS: banii sunt
 * doar ai proprietarului). Citirea e pe pagini de câte 1.000 de rânduri, ca o fermă cu multe recoltări sau comenzi să
 * nu piardă rânduri la limita PostgREST. Fără `auto_cheie` în select: coloana vine din migrarea §2, iar rândurile
 * automate de manoperă se recunosc și după marcajul din descriere.
 */
import type { DateAnual } from '@/lib/rapoarte/anual'

type Rezultat = { data: unknown[] | null; error: { message?: string; code?: string } | null }
type Interogare = PromiseLike<Rezultat> & { range: (de: number, pana: number) => Interogare; order: (coloana: string, optiuni?: { ascending?: boolean }) => Interogare }
type ClientCitire = { from: (tabel: string) => { select: (coloane: string) => Interogare } }

const PAGINA = 1000
/** Plasă de siguranță (500.000 de rânduri pe tabel): la atingere, raportul dă eroare, nu sume trunchiate. */
const MAX_PAGINI = 500

class EroareCitire extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message)
  }
}

async function toateRandurile<T>(client: ClientCitire, tabel: string, coloane: string): Promise<T[]> {
  const randuri: T[] = []
  for (let pagina = 0; ; pagina += 1) {
    if (pagina >= MAX_PAGINI) {
      throw new Error(`Prea multe rânduri în ${tabel} pentru raportul anual (peste ${MAX_PAGINI * PAGINA}).`)
    }
    const { data, error } = await client
      .from(tabel)
      .select(coloane)
      .order('id', { ascending: true })
      .range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1)
    if (error) throw new EroareCitire(error.message || `Nu s-a putut citi ${tabel}.`, error.code)
    const bucata = (data ?? []) as T[]
    randuri.push(...bucata)
    if (bucata.length < PAGINA) return randuri
  }
}

const COLOANA_PLATA_PARTIALA = 'suma_incasata_partial_lei'
const COLOANE_VANZARI = 'id,data,cantitate_kg,pret_lei_kg,status_plata,client_id,comanda_id'

/** Fără migrarea plăților parțiale (`20261120090000`), vânzările se citesc fără coloană: plata parțială = 0. */
async function citesteVanzari(client: ClientCitire): Promise<DateAnual['vanzari']> {
  try {
    return await toateRandurile<DateAnual['vanzari'][number]>(client, 'vanzari', `${COLOANE_VANZARI},${COLOANA_PLATA_PARTIALA}`)
  } catch (eroare) {
    const lipsesteColoana =
      eroare instanceof EroareCitire &&
      (eroare.code === '42703' || eroare.code === 'PGRST204' || eroare.message.includes(COLOANA_PLATA_PARTIALA))
    if (!lipsesteColoana) throw eroare
    const randuri = await toateRandurile<Omit<DateAnual['vanzari'][number], 'suma_incasata_partial_lei'>>(client, 'vanzari', COLOANE_VANZARI)
    return randuri.map((r) => ({ ...r, suma_incasata_partial_lei: null }))
  }
}

export async function citesteDateAnual(supabase: unknown): Promise<DateAnual> {
  const client = supabase as ClientCitire
  const [vanzari, comenzi, recoltari, cheltuieli, investitii, culegatori, clienti, butasi] = await Promise.all([
    citesteVanzari(client),
    toateRandurile<DateAnual['comenzi'][number]>(client, 'comenzi', 'id,status,data_livrare,data_comanda,cantitate_kg,pret_per_kg,order_kind,data_origin,linked_vanzare_id'),
    toateRandurile<DateAnual['recoltari'][number]>(client, 'recoltari', 'id,data,culegator_id,kg_cal1,kg_cal2,pret_lei_pe_kg_snapshot,valoare_munca_lei'),
    toateRandurile<DateAnual['cheltuieli'][number]>(client, 'cheltuieli_diverse', 'id,data,categorie,descriere,suma_lei'),
    toateRandurile<DateAnual['investitii'][number]>(client, 'investitii', 'id,data,categorie,suma_lei'),
    toateRandurile<DateAnual['culegatori'][number]>(client, 'culegatori', 'id,nume_prenume,tarif_lei_kg,status_activ'),
    toateRandurile<DateAnual['clienti'][number]>(client, 'clienti', 'id,tip'),
    toateRandurile<NonNullable<DateAnual['butasi']>[number]>(client, 'vanzari_butasi', 'id,status,total_lei,data_livrare_estimata,data_comanda'),
  ])
  return { vanzari, comenzi, recoltari, cheltuieli, investitii, culegatori, clienti, butasi }
}
