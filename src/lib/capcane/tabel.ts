/**
 * Tabelul capcanelor pe desktop (promptul 36, §A2): un rând pe grup (capcanele de același tip de pe o parcelă). Pur,
 * testat. Starea vine din `stareGrup` (aceeași ca lista: capturile din săptămâna ultimei verificări, „peste prag”).
 */
import { ETICHETA_TIP_CAPCANA, normalizeTip, type GrupCapcane, type StareGrup } from '@/lib/capcane'

export interface RandTabelCapcane {
  id: string
  parcela: string
  tip: string
  bucati: number
  activa: boolean
  ultimaVerificare: string | null
  capturiSaptamana: number | null
  pestePrag: boolean
}

/** Activele întâi (după parcelă), apoi cele scoase. */
export function randuriTabelCapcane(
  grupuri: readonly GrupCapcane[],
  starePeGrup: ReadonlyMap<string, StareGrup>,
  numeParcele: ReadonlyMap<string, string>,
): RandTabelCapcane[] {
  return grupuri
    .map((grup) => {
      const stare = starePeGrup.get(grup.id)
      const activa = grup.status === 'activa'
      return {
        id: grup.id,
        parcela: numeParcele.get(grup.parcela_id) ?? 'Parcelă',
        tip: ETICHETA_TIP_CAPCANA[normalizeTip(grup.tip)].replace(' (atractant)', ''),
        bucati: grup.nr_bucati,
        activa,
        ultimaVerificare: stare?.ultimaVerificare ?? null,
        capturiSaptamana: stare?.capturiSaptamana ?? null,
        pestePrag: activa && stare?.pestePrag === true,
      }
    })
    .sort((a, b) => Number(b.activa) - Number(a.activa) || a.parcela.localeCompare(b.parcela, 'ro', { numeric: true }) || a.tip.localeCompare(b.tip, 'ro'))
}
