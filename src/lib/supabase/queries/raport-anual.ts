/**
 * Datele raportului anual (promptul 38-financiar, §4), citite pe server cu sesiunea utilizatorului (RLS: banii sunt
 * doar ai proprietarului). Citirea e pe pagini de câte 1.000 de rânduri, ca o fermă cu multe recoltări sau comenzi să
 * nu piardă rânduri la limita PostgREST. Fără `auto_cheie` în select: coloana vine din migrarea §2, iar rândurile
 * automate de manoperă se recunosc și după marcajul din descriere.
 */
import type { DateAnual } from '@/lib/rapoarte/anual'

type Rezultat = { data: unknown[] | null; error: { message?: string } | null }
type Interogare = PromiseLike<Rezultat> & { range: (de: number, pana: number) => Interogare; order: (coloana: string, optiuni?: { ascending?: boolean }) => Interogare }
type ClientCitire = { from: (tabel: string) => { select: (coloane: string) => Interogare } }

const PAGINA = 1000
const MAX_PAGINI = 50

async function toateRandurile<T>(client: ClientCitire, tabel: string, coloane: string): Promise<T[]> {
  const randuri: T[] = []
  for (let pagina = 0; pagina < MAX_PAGINI; pagina += 1) {
    const { data, error } = await client
      .from(tabel)
      .select(coloane)
      .order('id', { ascending: true })
      .range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1)
    if (error) throw new Error(error.message || `Nu s-a putut citi ${tabel}.`)
    const bucata = (data ?? []) as T[]
    randuri.push(...bucata)
    if (bucata.length < PAGINA) break
  }
  return randuri
}

export async function citesteDateAnual(supabase: unknown): Promise<DateAnual> {
  const client = supabase as ClientCitire
  const [vanzari, comenzi, recoltari, cheltuieli, investitii, culegatori, clienti] = await Promise.all([
    toateRandurile<DateAnual['vanzari'][number]>(client, 'vanzari', 'id,data,cantitate_kg,pret_lei_kg,status_plata,suma_incasata_partial_lei,client_id,comanda_id'),
    toateRandurile<DateAnual['comenzi'][number]>(client, 'comenzi', 'id,status,data_livrare,data_comanda,cantitate_kg,pret_per_kg,order_kind,data_origin,linked_vanzare_id'),
    toateRandurile<DateAnual['recoltari'][number]>(client, 'recoltari', 'id,data,culegator_id,kg_cal1,kg_cal2,pret_lei_pe_kg_snapshot,valoare_munca_lei'),
    toateRandurile<DateAnual['cheltuieli'][number]>(client, 'cheltuieli_diverse', 'id,data,categorie,descriere,suma_lei'),
    toateRandurile<DateAnual['investitii'][number]>(client, 'investitii', 'id,data,categorie,suma_lei'),
    toateRandurile<DateAnual['culegatori'][number]>(client, 'culegatori', 'id,nume_prenume,tarif_lei_kg,status_activ'),
    toateRandurile<DateAnual['clienti'][number]>(client, 'clienti', 'id,tip'),
  ])
  return { vanzari, comenzi, recoltari, cheltuieli, investitii, culegatori, clienti }
}
