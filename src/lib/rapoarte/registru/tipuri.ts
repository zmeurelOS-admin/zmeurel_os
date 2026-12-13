/**
 * Registrul-jurnal de încasări și plăți, cod 14-1-1/b (OMFP 170/2015; promptul 43): datele citite din bază și
 * rezultatul. Doar coloanele folosite, ca testele să poată construi seturi mici.
 */

export const DOCUMENT_TIPURI = ['bon', 'factura', 'chitanta', 'extras', 'altul'] as const
export type DocumentTip = (typeof DOCUMENT_TIPURI)[number]

/** Cum s-a plătit, cum se scrie în bază. `card` și `transfer` merg pe coloana „Bancă”. */
export type MetodaPlata = 'cash' | 'transfer' | 'card'

interface CuDocument {
  document_tip?: string | null
  document_nr?: string | null
}

export interface VanzareRegistru {
  id: string
  data: string
  client_id: string | null
  comanda_id: string | null
  cantitate_kg: number | null
  pret_lei_kg: number | null
  status_plata: string | null
  data_incasare: string | null
  suma_incasata_partial_lei?: number | null
  data_incasare_partiala?: string | null
  created_at: string | null
}

/** Un rând din jurnalul încasărilor: `vanzari_incasari` sau `vanzari_butasi_plati`. */
export interface IncasareJurnal extends CuDocument {
  id: string
  /** Vânzarea sau comanda de material săditor. */
  sursa_id: string
  suma_lei: number | null
  data: string
  metoda?: string | null
  created_at: string | null
}

export interface ComandaRegistru {
  id: string
  order_kind: string | null
  client_nume_manual: string | null
}

export interface ButasiRegistru {
  id: string
  status: string | null
  client_id: string | null
  client_nume_manual: string | null
  avans_suma: number | null
  avans_data: string | null
  data_comanda: string | null
  created_at: string | null
}

export interface CheltuialaRegistru extends CuDocument {
  id: string
  data: string
  categorie: string | null
  descriere: string | null
  furnizor: string | null
  suma_lei: number | null
  metoda_plata?: string | null
  auto_cheie?: string | null
  created_at: string | null
}

export interface InvestitieRegistru extends CuDocument {
  id: string
  data: string
  categorie: string | null
  descriere: string | null
  furnizor: string | null
  suma_lei: number | null
  metoda_plata?: string | null
  created_at: string | null
}

export interface ClientRegistru {
  id: string
  nume_client: string | null
}

/** Ce se poate nota pe un rând: cum s-a plătit și documentul. */
export interface NotaPlata {
  metoda: MetodaPlata | null
  documentTip: DocumentTip | null
  documentNr: string
}

/** Antetul registrului, din Actele fermei. */
export interface AntetRegistru {
  denumire: string
  cui: string
  adresa: string
}

export interface DateRegistru {
  vanzari: readonly VanzareRegistru[]
  /** Lipsă = migrarea promptului 43 nu e aplicată; încasările se citesc de pe vânzare. */
  incasariVanzari?: readonly IncasareJurnal[]
  comenzi: readonly ComandaRegistru[]
  butasi: readonly ButasiRegistru[]
  platiButasi?: readonly IncasareJurnal[]
  cheltuieli: readonly CheltuialaRegistru[]
  investitii: readonly InvestitieRegistru[]
  clienti: readonly ClientRegistru[]
}

export type SursaRand = 'vanzare' | 'butasi' | 'cheltuiala' | 'manopera' | 'investitie'

/** Cele 4 coloane de bani ale modelului. */
export interface Sume {
  incasariNumerar: number
  incasariBanca: number
  platiNumerar: number
  platiBanca: number
}

export interface RandJurnal extends Sume {
  /** Unică în registru. */
  cheie: string
  /** Nr. crt., de la 1 pe an. */
  nr: number
  /** `AAAA-LL-ZZ` */
  data: string
  sursa: SursaRand
  sursaId: string
  /** Rândul din jurnalul încasărilor; `null` = încă citit de pe vânzare / comandă. */
  incasareId: string | null
  explicatie: string
  /** „Factură nr. 12”; gol = fără document (nu se inventează). */
  document: string
  documentTip: DocumentTip | null
  documentNr: string
  metoda: MetodaPlata | null
  /** Metoda nu e notată: rândul stă la numerar, cu semn în ecran (nu în PDF / Excel). */
  faraMetoda: boolean
}

export interface RandExclus {
  data: string
  lei: number
}

export interface LunaRegistru {
  /** `AAAA-LL` */
  luna: string
  randuri: RandJurnal[]
  total: Sume
  /** De la 1 ianuarie până la sfârșitul lunii. */
  cumulat: Sume
}

export interface Registru {
  an: number
  randuri: RandJurnal[]
  /** Doar lunile cu operațiuni. */
  luni: LunaRegistru[]
  total: Sume
  /** Cheltuielile și investițiile cu descrierea „estimare…”. */
  estimari: RandExclus[]
  /** Rândurile cu data după azi (lunile viitoare ale cheltuielilor recurente). */
  viitoare: RandExclus[]
}
