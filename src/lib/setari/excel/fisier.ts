/**
 * Fișierul `.xlsx` al fermei: prima foaie „Despre”, apoi foile din `foi.ts`. Biblioteca `xlsx` se încarcă abia la
 * descărcare. Un text e scris mereu ca text (`t: 's'`): „=1+1” notat de om rămâne ce a scris, nu devine formulă.
 */
import { APP_NAME } from '@/lib/brand'
import { serieExcel } from '@/lib/rapoarte/registru/excel'

import type { CarteFerma, Celula, FelColoana } from './foi'

/** Excel nu primește mai mult de 32.767 de caractere într-o celulă. */
const MAX_TEXT = 32_000
const FORMAT: Partial<Record<FelColoana, string>> = { lei: '#,##0.00', cantitate: '#,##0.###', intreg: '#,##0' }
const FORMAT_ZI = 'dd\\.mm\\.yyyy'

export interface DespreFisier {
  numeFerma: string
  /** Ziua descărcării, `AAAA-LL-ZZ`. */
  azi: string
}

const numarRanduri = (n: number) => (n === 1 ? '1 rând' : `${n} ${n % 100 >= 20 || (n % 100 === 0 && n > 0) ? 'de ' : ''}rânduri`)

/** Prima foaie: ferma, ziua, ce e în fișier și, dacă e cazul, ce lipsește. */
export function randuriDespre(carte: CarteFerma, { numeFerma, azi }: DespreFisier): Celula[][] {
  const randuri: Celula[][] = [
    ['Ferma', numeFerma],
    ['Descărcat la', { zi: azi }],
    ['Făcut cu', APP_NAME],
    [],
    ['Ce e în fișier', null],
    ...carte.foi.map((foaie): Celula[] => [foaie.nume, numarRanduri(foaie.randuri.length)]),
  ]
  if (carte.foi.length === 0) randuri.push(['Nu ai încă nimic notat.', null])
  if (carte.lipsesc.length > 0 || carte.incomplete.length > 0) {
    randuri.push([], ['Ce nu s-a putut citi', null])
    for (const nume of carte.lipsesc) randuri.push([nume, 'lipsește: descarcă fișierul din nou'])
    for (const nume of carte.incomplete) randuri.push([nume, 'incompletă: descarcă fișierul din nou'])
  }
  randuri.push([], ['Sumele sunt în lei. Foile fără niciun rând nu apar.', null])
  return randuri
}

const slug = (nume: string) =>
  nume
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '')

/** „ferma-popescu-2026-12-31.xlsx”. */
export const numeFisierFerma = ({ numeFerma, azi }: DespreFisier): string => `${slug(numeFerma) || 'ferma'}-${azi}.xlsx`

function celula(valoare: Celula, fel: FelColoana) {
  if (valoare === null) return null
  if (typeof valoare === 'object') return { t: 'n' as const, v: serieExcel(valoare.zi), z: FORMAT_ZI }
  if (typeof valoare === 'number') return { t: 'n' as const, v: valoare, z: FORMAT[fel] ?? 'General' }
  return { t: 's' as const, v: valoare.slice(0, MAX_TEXT) }
}

export async function fisierExcelFerma(carte: CarteFerma, despre: DespreFisier): Promise<{ nume: string; continut: ArrayBuffer }> {
  const XLSX = await import('xlsx')
  const registru = XLSX.utils.book_new()
  const adauga = (nume: string, randuri: Celula[][], fel: (coloana: number) => FelColoana, latimi: number[], filtru: boolean) => {
    const tabel = XLSX.utils.aoa_to_sheet(randuri.map((rand) => rand.map((valoare, coloana) => celula(valoare, fel(coloana)))))
    tabel['!cols'] = latimi.map((wch) => ({ wch }))
    if (filtru && tabel['!ref']) tabel['!autofilter'] = { ref: tabel['!ref'] }
    XLSX.utils.book_append_sheet(registru, tabel, nume)
  }
  adauga('Despre', randuriDespre(carte, despre), () => 'text', [30, 44], false)
  for (const foaie of carte.foi) {
    adauga(foaie.nume, [foaie.coloane.map((coloana) => coloana.titlu), ...foaie.randuri], (i) => foaie.coloane[i].fel, foaie.coloane.map((coloana) => coloana.latime), true)
  }
  return { nume: numeFisierFerma(despre), continut: XLSX.write(registru, { type: 'array', bookType: 'xlsx', compression: true }) as ArrayBuffer }
}
