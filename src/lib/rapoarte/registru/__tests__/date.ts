import type { CheltuialaRegistru, DateRegistru, IncasareJurnal, InvestitieRegistru, VanzareRegistru } from '../tipuri'

export const vanzare = (p: Partial<VanzareRegistru> & { id: string }): VanzareRegistru => ({
  data: '2026-06-10', client_id: null, comanda_id: null, cantitate_kg: 10, pret_lei_kg: 20, status_plata: 'platit', data_incasare: '2026-06-10',
  suma_incasata_partial_lei: null, data_incasare_partiala: null, created_at: '2026-06-10T08:00:00+00:00', ...p,
})
export const jurnal = (p: Partial<IncasareJurnal> & { id: string; sursa_id: string; suma_lei: number; data: string }): IncasareJurnal => ({
  metoda: null, document_tip: null, document_nr: null, created_at: `${p.data}T09:00:00+00:00`, ...p,
})
export const cheltuiala = (p: Partial<CheltuialaRegistru> & { id: string }): CheltuialaRegistru => ({
  data: '2026-06-12', categorie: 'Combustibil', descriere: null, furnizor: null, suma_lei: 100, metoda_plata: null, auto_cheie: null, created_at: '2026-06-12T08:00:00+00:00', ...p,
})
export const investitie = (p: Partial<InvestitieRegistru> & { id: string }): InvestitieRegistru => ({
  data: '2026-06-15', categorie: 'Irigații', descriere: null, furnizor: null, suma_lei: 500, metoda_plata: null, created_at: '2026-06-15T08:00:00+00:00', ...p,
})
export const date = (p: Partial<DateRegistru> = {}): DateRegistru => ({ vanzari: [], comenzi: [], butasi: [], cheltuieli: [], investitii: [], clienti: [], ...p })
