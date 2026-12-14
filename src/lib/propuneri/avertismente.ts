/** Are tratamentul din frază ceva de văzut înainte de salvare (maxim pe sezon, interval, pauza peste cules)? */
import { avertizareCulesLaTratament } from '@/lib/analize/memento'
import { avertismenteStropire, type AplicareIstoric } from '@/lib/tratamente/avertismente'
import { pauzaCiorna, type CiornaTratament } from '@/lib/tratamente/formular'
import type { AplicareRow } from '@/lib/tratamente/model'
import { ziuaRo } from '@/lib/tratamente/zile'

function istoricDin(aplicari: readonly AplicareRow[]): AplicareIstoric[] {
  return aplicari.flatMap((aplicare) => {
    const zi = aplicare.status === 'aplicata' ? ziuaRo(aplicare.data_aplicata) : null
    if (!zi) return []
    const produse =
      aplicare.produse.length > 0
        ? aplicare.produse.map((produs) => ({ produsId: produs.produs_id, nume: produs.produs_nume_snapshot, frac: produs.frac_irac_snapshot }))
        : aplicare.produs
          ? [{ produsId: aplicare.produs.id, nume: aplicare.produs.nume_comercial ?? 'Produs', frac: aplicare.produs.frac_irac }]
          : []
    return [{ parcelaId: aplicare.parcela_id, zi, produse }]
  })
}

export function areAvertismenteTratament(
  ciorna: CiornaTratament,
  zi: string,
  date: { azi: string; aplicari: readonly AplicareRow[]; numeParcela: (id: string) => string; dataCules: (id: string) => string | null },
): boolean {
  const parcele = ciorna.parcelaIds.map((id) => ({ id, parcelaId: id, nume: date.numeParcela(id), dataCules: date.dataCules(id) }))
  if (avertizareCulesLaTratament({ pauzaZile: pauzaCiorna(ciorna.produse).zile, ziAplicare: zi, parcele })) return true
  if (ciorna.metoda !== 'stropire') return false
  return (
    avertismenteStropire({
      produse: ciorna.produse.map((produs) => ({
        produsId: produs.produsId,
        nume: produs.nume,
        frac: produs.frac,
        nrMaxPeSezon: produs.nrMaxPeSezon,
        intervalMinZile: produs.intervalMinZile,
      })),
      parcele,
      istoric: istoricDin(date.aplicari),
      zi,
      azi: date.azi,
    }).length > 0
  )
}
