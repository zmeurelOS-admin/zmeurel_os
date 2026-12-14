/**
 * Banii de pe factură (promptul 45, §1.4). Prețul rândului e cu TVA, adică ce s-a plătit. TVA-ul se împarte pe
 * rânduri doar când diferența până la total e exact TVA-ul; altfel nu se pune nicio diferență singură.
 */
import type { FacturaCitita, RandFactura } from './schema'

export const TOLERANTA_LEI = 0.05

const bani = (value: number) => Math.round(value * 100) / 100

function valoareBruta(rand: RandFactura): number | null {
  if (rand.valoare_cu_tva !== null) return rand.valoare_cu_tva
  if (rand.valoare_fara_tva !== null && rand.valoare_tva !== null) return rand.valoare_fara_tva + rand.valoare_tva
  return null
}

function valoareDeBaza(rand: RandFactura): number | null {
  const bruta = valoareBruta(rand)
  if (bruta !== null) return bruta
  if (rand.valoare_fara_tva !== null) return rand.valoare_fara_tva
  return rand.cantitate !== null && rand.pret_unitar !== null ? rand.cantitate * rand.pret_unitar : null
}

/** Prețul fiecărui rând, cu TVA. `null` = nu se vede pe document. */
export function preturiRanduri(factura: Pick<FacturaCitita, 'randuri' | 'total' | 'total_tva' | 'total_fara_tva'>): Array<number | null> {
  const baze = factura.randuri.map(valoareDeBaza)
  const preturi = baze.map((value) => (value === null ? null : bani(value)))
  const { total, total_tva: tva, total_fara_tva: faraTva } = factura
  if (total === null || factura.randuri.every((rand) => valoareBruta(rand) !== null) || preturi.some((value) => value === null)) return preturi

  const suma = bani((preturi as number[]).reduce((s, value) => s + value, 0))
  const diferenta = bani(total - suma)
  if (diferenta <= TOLERANTA_LEI || suma <= 0) return preturi
  const esteTva =
    (tva !== null && tva > 0 && Math.abs(diferenta - tva) <= TOLERANTA_LEI) || (faraTva !== null && Math.abs(faraTva - suma) <= TOLERANTA_LEI)
  if (!esteTva) return preturi

  const impartite = (preturi as number[]).map((value) => bani(value + (value * diferenta) / suma))
  // Bănuții rămași merg pe rândul cel mai mare.
  const rest = bani(total - impartite.reduce((s, value) => s + value, 0))
  const celMaiMare = impartite.indexOf(Math.max(...impartite))
  impartite[celMaiMare] = bani(impartite[celMaiMare] + rest)
  return impartite
}

/** Diferența dintre totalul de pe document și suma rândurilor, sau `null` dacă se potrivesc (ori nu se vede totalul). */
export function diferentaFataDeTotal(total: number | null, sumaRanduri: number): number | null {
  if (total === null) return null
  const diferenta = bani(total - sumaRanduri)
  return Math.abs(diferenta) > TOLERANTA_LEI ? diferenta : null
}
