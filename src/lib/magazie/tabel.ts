/**
 * Tabelul Magaziei pe desktop (promptul 36, §A2): produs, stoc, unitate, prag, pe terminate și, doar la proprietar,
 * valoarea. Pur, testat. Operatorul nu primește prețuri (RPC-ul `magazie_stoc()` le întoarce `null`), iar coloana
 * valorii nu există pentru el nici în tabel, nici în CSV.
 */
import type { StocProdus } from './stoc'

export interface RandTabelMagazie {
  id: string
  produs: string
  stoc: number
  unitate: string
  prag: number | null
  peTerminate: boolean
  /** `null` pentru operator sau fără intrări cu preț. */
  valoare: number | null
}

/** Pe terminate întâi, apoi după nume. */
export function randuriTabelMagazie(stoc: readonly StocProdus[], { esteProprietar }: { esteProprietar: boolean }): RandTabelMagazie[] {
  return stoc
    .map((rand) => ({
      id: rand.produs_id,
      produs: rand.nume,
      stoc: rand.stoc,
      unitate: rand.unitate,
      prag: rand.prag,
      peTerminate: rand.pe_terminate,
      valoare: esteProprietar ? rand.valoare : null,
    }))
    .sort((a, b) => Number(b.peTerminate) - Number(a.peTerminate) || a.produs.localeCompare(b.produs, 'ro', { numeric: true }))
}

/** Ce coloane are tabelul: valoarea doar la proprietar. */
export function coloaneTabelMagazie({ esteProprietar }: { esteProprietar: boolean }): Array<'produs' | 'stoc' | 'unitate' | 'prag' | 'pe_terminate' | 'valoare'> {
  return esteProprietar ? ['produs', 'stoc', 'unitate', 'prag', 'pe_terminate', 'valoare'] : ['produs', 'stoc', 'unitate', 'prag', 'pe_terminate']
}
