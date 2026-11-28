/**
 * Tabelul analizelor pe desktop (promptul 36, §A2): data prelevării, parcelele (toate numele, nu „4 parcele”),
 * laboratorul, starea și buletinul. Pur, testat. Ordinea e a listei (`ordoneazaAnalize`: cele la laborator sus).
 */
import { ordoneazaAnalize } from './lista'
import type { AnalizaRow } from './model'

export const ETICHETA_STARE_ANALIZA: Record<AnalizaRow['status'], string> = {
  la_laborator: 'La laborator',
  conform: 'Conform',
  neconform: 'Neconform',
}

export interface RandTabelAnaliza {
  id: string
  dataPrelevare: string
  parcele: string
  laborator: string | null
  stare: AnalizaRow['status']
  buletin: string | null
}

export function randuriTabelAnalize(analize: readonly AnalizaRow[], numeParcele: ReadonlyMap<string, string>): RandTabelAnaliza[] {
  return ordoneazaAnalize(analize).map((analiza) => ({
    id: analiza.id,
    dataPrelevare: analiza.data_prelevare,
    parcele: analiza.parcele.map((id) => numeParcele.get(id) ?? 'Parcelă').join(', ') || 'Fără parcelă',
    laborator: analiza.laborator?.trim() || null,
    stare: analiza.status,
    buletin:
      analiza.status === 'la_laborator'
        ? null
        : [analiza.buletin_numar ? `nr. ${analiza.buletin_numar}` : null, analiza.buletin_data ?? null].filter(Boolean).join(' · ') || null,
  }))
}
