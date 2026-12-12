/**
 * Raportul financiar anual (promptul 38-financiar, §4): datele citite din bază, perioada și rezultatul calculului.
 * Tipurile sunt minime (doar coloanele folosite), ca testele să poată construi seturi mici de date.
 */

export interface VanzareAnual {
  id: string
  data: string
  cantitate_kg: number | null
  pret_lei_kg: number | null
  status_plata: string | null
  suma_incasata_partial_lei?: number | null
  client_id: string | null
  comanda_id: string | null
}

export interface ComandaAnual {
  id: string
  status: string | null
  data_livrare: string | null
  data_comanda?: string | null
  cantitate_kg: number | null
  pret_per_kg: number | null
  order_kind: string | null
  data_origin: string | null
  linked_vanzare_id?: string | null
}

export interface RecoltareAnual {
  id: string
  data: string
  culegator_id: string | null
  kg_cal1: number | null
  kg_cal2: number | null
  pret_lei_pe_kg_snapshot: number | null
  valoare_munca_lei: number | null
}

export interface CheltuialaAnual {
  id: string
  data: string
  categorie: string | null
  descriere: string | null
  suma_lei: number | null
  auto_cheie?: string | null
}

export interface InvestitieAnual {
  id: string
  data: string
  categorie: string | null
  suma_lei: number | null
}

export interface CulegatorAnual {
  id: string
  nume_prenume: string | null
  tarif_lei_kg: number | null
  status_activ: boolean | null
}

export interface ClientAnual {
  id: string
  tip: string | null
}

/** Comanda de material săditor (`vanzari_butasi`): doar pentru rândul „Material săditor, neinclus” (promptul 40, §3). */
export interface ButasiAnual {
  id: string
  status: string | null
  total_lei: number | null
  data_livrare_estimata: string | null
  data_comanda: string | null
}

export interface DateAnual {
  vanzari: readonly VanzareAnual[]
  comenzi: readonly ComandaAnual[]
  recoltari: readonly RecoltareAnual[]
  cheltuieli: readonly CheltuialaAnual[]
  investitii: readonly InvestitieAnual[]
  culegatori: readonly CulegatorAnual[]
  clienti: readonly ClientAnual[]
  /** Lipsă sau goală = ferma nu vinde material săditor (rândul nu apare). */
  butasi?: readonly ButasiAnual[]
}

export interface PerioadaAnual {
  tip: 'an' | 'sezon'
  /** `AAAA-LL-ZZ`, capetele incluse. */
  start: string
  end: string
  /** „anul 2026” / „sezonul 01.03.2026 – 30.11.2026”. */
  eticheta: string
  /** Anul pentru `tip: 'an'` (și anul de început la sezon). */
  an: number
}
