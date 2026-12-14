/**
 * Potrivirea unei denumiri de pe factură cu produsele fermei (Magazia și catalogul). Se face pe telefon, nu în model:
 * funcție pură (promptul 45, §1.3).
 */
import { curataDenumirea, type Cuvant, type DenumireCurata } from './text'

export const PRAG_ALES = 0.85
export const PRAG_ALEGE = 0.6
/** Al doilea candidat la mai puțin de atât de primul = nu aleg eu. */
const DISTANTA_SIGURA = 0.1

export interface ProdusDePotrivit {
  id: string
  nume: string
  tip: string
  inMagazie: boolean
}

export interface Candidat extends ProdusDePotrivit {
  scor: number
}

export type Potrivire =
  | { fel: 'ales'; ales: Candidat; candidati: Candidat[] }
  | { fel: 'alege'; candidati: Candidat[] }
  | { fel: 'nou'; candidati: Candidat[] }

/** Cel mult o literă greșită (citirea din poză). */
function oLiteraDiferenta(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1)
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
}

function asemanare(factura: Cuvant, produs: Cuvant): number {
  if (factura.text === produs.text) return 1
  if (factura.prescurtat && factura.text.length >= 3 && produs.text.startsWith(factura.text)) return 0.9
  if (factura.text.length >= 5 && produs.text.length >= 5 && oLiteraDiferenta(factura.text, produs.text)) return 0.9
  return 0
}

const acoperire = (cuvinte: readonly Cuvant[], fata: (cuvant: Cuvant) => number) =>
  cuvinte.reduce((suma, cuvant) => suma + fata(cuvant), 0) / cuvinte.length

export function scorDenumiri(factura: DenumireCurata, produs: DenumireCurata): number {
  if (factura.cuvinte.length === 0 || produs.cuvinte.length === 0) return 0
  const dinProdus = acoperire(produs.cuvinte, (p) => Math.max(...factura.cuvinte.map((f) => asemanare(f, p))))
  const dinFactura = acoperire(factura.cuvinte, (f) => Math.max(...produs.cuvinte.map((p) => asemanare(f, p))))
  const scor = 0.75 * dinProdus + 0.25 * dinFactura

  const lipsesc = produs.numere.filter((numar) => !factura.numere.includes(numar))
  if (lipsesc.length === 0) return scor
  // Alt număr în nume = alt produs („Kristalon 20-20-20” nu e „Kristalon 18-18-18”).
  if (factura.numere.length > 0) return Math.min(scor, 0.5)
  return scor - 0.05
}

export function potrivesteProdus(denumire: string, produse: readonly ProdusDePotrivit[]): Potrivire {
  const factura = curataDenumirea(denumire)
  const candidati = produse
    .map((produs) => ({ ...produs, scor: scorDenumiri(factura, curataDenumirea(produs.nume)) }))
    .filter((candidat) => candidat.scor > 0.2)
    .sort((a, b) => b.scor - a.scor || Number(b.inMagazie) - Number(a.inMagazie) || a.nume.localeCompare(b.nume, 'ro'))
    .slice(0, 5)

  const [primul, alDoilea] = candidati
  if (!primul || primul.scor < PRAG_ALEGE) return { fel: 'nou', candidati }
  const singur = !alDoilea || primul.scor - alDoilea.scor >= DISTANTA_SIGURA || (primul.inMagazie && !alDoilea.inMagazie && primul.scor >= alDoilea.scor)
  if (primul.scor >= PRAG_ALES && singur) return { fel: 'ales', ales: primul, candidati }
  return { fel: 'alege', candidati }
}
