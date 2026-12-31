/**
 * Culturile unui solar (tabelul `culturi`) puse pe rândul parcelei, la citire (promptul 53). Funcții pure, testate.
 *
 * Parcela unui solar nu ține cultura. Aici primește `culturi_solar` (câte una pe plantă) și, pentru texte și stadii,
 * `cultura` („Roșii” sau „Roșii, Castraveți”) și soiul, dacă e unul singur. În bază nu se scrie nimic.
 */
import { cheieCultura, numeCulturaScrisa } from '@/lib/parcele/culturi-ferma'
import { normalizeUnitateTip } from '@/lib/parcele/unitate'

export interface RandCulturaSolar {
  solar_id: string | null
  tip_planta: string | null
  soi: string | null
  nr_plante: number | null
  activa: boolean | null
}

interface ParcelaSolar {
  id: string
  tip_unitate?: string | null
  cultura?: string | null
  tip_fruct?: string | null
  soi?: string | null
  soi_plantat?: string | null
  nr_plante?: number | null
}

const scris = (text: string | null | undefined) => Boolean(text?.trim())

/** Solariile fără cultură scrisă pe parcelă (cele vechi și demo-ul au una și rămân cum sunt). */
export function solariiFaraCultura(parcele: readonly ParcelaSolar[]): string[] {
  return parcele
    .filter((parcela) => normalizeUnitateTip(parcela.tip_unitate) === 'solar' && !scris(parcela.cultura) && !scris(parcela.tip_fruct))
    .map((parcela) => parcela.id)
}

export function completeazaCulturiSolar<T extends ParcelaSolar>(
  parcele: readonly T[],
  randuri: readonly RandCulturaSolar[],
): Array<T & { culturi_solar?: Array<{ cultura: string; soi: string | null; plante: number | null }> }> {
  const deCompletat = new Set(solariiFaraCultura(parcele))
  return parcele.map((parcela) => {
    if (!deCompletat.has(parcela.id)) return parcela
    const active = randuri.filter((rand) => rand.solar_id === parcela.id && rand.activa !== false && scris(rand.tip_planta))
    if (active.length === 0) return parcela

    const peCheie = new Map<string, { cultura: string; soiuri: Set<string>; plante: number | null }>()
    for (const rand of active) {
      const cultura = numeCulturaScrisa(rand.tip_planta)
      const cheie = cheieCultura(cultura) ?? cultura
      const existent = peCheie.get(cheie) ?? { cultura, soiuri: new Set<string>(), plante: null }
      if (scris(rand.soi)) existent.soiuri.add(rand.soi!.trim())
      if (rand.nr_plante) existent.plante = (existent.plante ?? 0) + rand.nr_plante
      peCheie.set(cheie, existent)
    }
    const culturi = [...peCheie.values()].map(({ cultura, soiuri, plante }) => ({ cultura, soi: soiuri.size === 1 ? [...soiuri][0]! : null, plante }))
    const unica = culturi.length === 1 ? culturi[0]! : null
    return {
      ...parcela,
      cultura: culturi.map((item) => item.cultura).join(', '),
      soi: parcela.soi ?? unica?.soi ?? null,
      nr_plante: parcela.nr_plante ?? (culturi.some((item) => item.plante) ? culturi.reduce((total, item) => total + (item.plante ?? 0), 0) : null),
      culturi_solar: culturi,
    }
  })
}
