/**
 * Tabelul lucrărilor pe desktop (promptul 36, §A5): data, parcelele (toate numele), ce, cine, starea. Pur, testat.
 * „Cine” urmează regula din listă (`textCine`: proprietarul se vede pe sine ca „Tu”).
 */
import { textCine } from './formular'
import type { RandLucrare } from './jurnal'
import { titluLucrare } from './tipuri'

export interface RandTabelLucrare {
  id: string
  zi: string | null
  parcele: string
  ce: string
  cine: string | null
  stare: 'Făcută' | 'Planificată' | 'Întârziată'
}

export function stareLucrare(rand: Pick<RandLucrare, 'stare' | 'zi'>, azi: string | null): RandTabelLucrare['stare'] {
  if (rand.stare !== 'planificata') return 'Făcută'
  return azi !== null && rand.zi !== null && rand.zi < azi ? 'Întârziată' : 'Planificată'
}

export function randuriTabelLucrari(
  lucrari: readonly RandLucrare[],
  numeParcele: ReadonlyMap<string, string>,
  { azi, vedeProprietarul }: { azi: string | null; vedeProprietarul: boolean },
): RandTabelLucrare[] {
  return lucrari.map((rand) => ({
    id: rand.key,
    zi: rand.zi,
    parcele: rand.parcelaIds.map((id) => numeParcele.get(id) ?? 'Parcelă').join(', ') || 'Fără parcelă',
    ce: titluLucrare(rand),
    cine: textCine(rand.cine, vedeProprietarul),
    stare: stareLucrare(rand, azi),
  }))
}
