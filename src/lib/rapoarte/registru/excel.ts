/**
 * Registrul în Excel (promptul 43): un fișier `.xlsx` real, cu sumele ca numere și zilele ca date. `foaieRegistru`
 * e structura, pură și testată; biblioteca `xlsx` se încarcă abia la descărcare (ca importul de clienți).
 */
import { COD_REGISTRU, COLOANE_OFICIALE, TITLU_REGISTRU, numeFisierRegistru, numeLuna, perioadaRegistru, type ExportRegistru } from './texte'
import type { Sume } from './tipuri'

export type CelulaFoaie = string | number | { zi: string } | null

export interface FoaieRegistru {
  randuri: CelulaFoaie[][]
  /** `[rând, coloană, până la rând, până la coloană]`, de la 0. */
  imbinari: [number, number, number, number][]
  /** Lățimile coloanelor, în caractere. */
  latimi: number[]
}

const sume = (valori: Sume, gol: boolean): CelulaFoaie[] =>
  [valori.incasariNumerar, valori.incasariBanca, valori.platiNumerar, valori.platiBanca].map((valoare) => (gol && valoare === 0 ? null : valoare))

export function foaieRegistru(input: ExportRegistru): FoaieRegistru {
  const { registru, antet } = input
  const randuri: CelulaFoaie[][] = [
    [antet.denumire || 'Denumirea:'],
    [`CUI / CIF: ${antet.cui}`.trim()],
    [antet.adresa || 'Adresa:'],
    [`${TITLU_REGISTRU} (${COD_REGISTRU}) · ${perioadaRegistru(input)}`],
    [],
    [...COLOANE_OFICIALE.slice(0, 4), 'Încasări (lei)', null, 'Plăți (lei)', null],
    [null, null, null, null, ...COLOANE_OFICIALE.slice(4)],
    [0, 1, 2, 3, 4, 5, 6, 7],
  ]
  const imbinari: FoaieRegistru['imbinari'] = [
    ...[0, 1, 2, 3].map((rand): [number, number, number, number] => [rand, 0, rand, 7]),
    ...[0, 1, 2, 3].map((coloana): [number, number, number, number] => [5, coloana, 6, coloana]),
    [5, 4, 5, 5],
    [5, 6, 5, 7],
  ]
  for (const luna of registru.luni) {
    for (const rand of luna.randuri) randuri.push([rand.nr, { zi: rand.data }, rand.document || null, rand.explicatie, ...sume(rand, true)])
    randuri.push([null, null, null, `Total ${numeLuna(luna.luna).toLocaleLowerCase('ro-RO')}`, ...sume(luna.total, false)])
    randuri.push([null, null, null, `Cumulat de la 1 ianuarie ${luna.luna.slice(0, 4)}`, ...sume(luna.cumulat, false)])
  }
  randuri.push([], [null, null, null, 'Întocmit:'])
  return { randuri, imbinari, latimi: [8, 12, 24, 60, 14, 14, 14, 14] }
}

/** Ziua ca număr de serie Excel (1 = 1 ianuarie 1900), fără fus orar. */
export const serieExcel = (zi: string): number => Date.UTC(Number(zi.slice(0, 4)), Number(zi.slice(5, 7)) - 1, Number(zi.slice(8, 10))) / 86_400_000 + 25_569

/** Fișierul gata de salvat. */
export async function fisierExcelRegistru(input: ExportRegistru): Promise<{ nume: string; continut: ArrayBuffer }> {
  const XLSX = await import('xlsx')
  const foaie = foaieRegistru(input)
  const tabel = XLSX.utils.aoa_to_sheet(
    foaie.randuri.map((rand, index) =>
      rand.map((celula, coloana) => {
        if (celula === null) return null
        if (typeof celula === 'object') return { t: 'n', v: serieExcel(celula.zi), z: 'dd\\.mm\\.yyyy' }
        // Rândurile 0–7 sunt antetul și capul; coloanele 4–7 sunt sumele.
        if (typeof celula === 'number' && index > 7 && coloana >= 4) return { t: 'n', v: celula, z: '#,##0.00' }
        return celula
      }),
    ),
  )
  tabel['!merges'] = foaie.imbinari.map(([r1, c1, r2, c2]) => ({ s: { r: r1, c: c1 }, e: { r: r2, c: c2 } }))
  tabel['!cols'] = foaie.latimi.map((wch) => ({ wch }))
  const carte = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(carte, tabel, 'Registru')
  return { nume: `${numeFisierRegistru(input)}.xlsx`, continut: XLSX.write(carte, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer }
}
