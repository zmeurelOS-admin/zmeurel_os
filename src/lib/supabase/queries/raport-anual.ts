/**
 * Datele raportului anual (promptul 38-financiar, §4), citite pe server cu sesiunea utilizatorului (RLS: banii sunt
 * doar ai proprietarului). Citirea e pe pagini de câte 1.000 de rânduri, ca o fermă cu multe recoltări sau comenzi să
 * nu piardă rânduri la limita PostgREST. Fără `auto_cheie` în select: coloana vine din migrarea §2, iar rândurile
 * automate de manoperă se recunosc și după marcajul din descriere.
 */
import type { DateAnual } from '@/lib/rapoarte/anual'
import { EroareCitire, toateRandurile, type ClientCitire } from '@/lib/supabase/toate-randurile'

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
