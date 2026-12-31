/** Potrivirea numelor spuse în frază cu parcelele și oamenii fermei. Când sunt mai mulți, nu alege: întreabă. */
import { numeCulturaScrisa } from '@/lib/parcele/culturi-ferma'

import { curat } from './text'

export interface ParcelaDeGasit {
  id: string
  nume_parcela: string | null
  cultura?: string | null
  tip_fruct?: string | null
  soi_plantat?: string | null
  soi?: string | null
}

export interface PersoanaDeGasit {
  id: string
  nume: string
}

const cuvinte = (text: string) => curat(text).replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(Boolean)

/** Toate cuvintele spuse se regăsesc în numele de parcelă sau în soi („parcela 2” ≠ „parcela 12”). */
function areCuvintele(tinta: string, spuse: readonly string[]): boolean {
  const ale = cuvinte(tinta)
  return spuse.every((spus) => (/^\d+$/.test(spus) ? ale.includes(spus) : ale.some((cuvant) => cuvant === spus || (spus.length >= 4 && cuvant.startsWith(spus)))))
}

export interface ParcelaAmbigua {
  spus: string
  candidati: ParcelaDeGasit[]
}

export interface ParceleGasite {
  ids: string[]
  ambigue: ParcelaAmbigua[]
  /** Spuse, dar fără nicio parcelă. */
  negasite: string[]
}

export function potrivesteParcele(spuse: readonly string[], parcele: readonly ParcelaDeGasit[]): ParceleGasite {
  const gasite: ParceleGasite = { ids: [], ambigue: [], negasite: [] }
  const adauga = (ids: string[]) => {
    for (const id of ids) if (!gasite.ids.includes(id)) gasite.ids.push(id)
  }
  for (const spus of spuse) {
    if (/\btoate\b|\btoata ferma\b/.test(curat(spus))) {
      adauga(parcele.map((parcela) => parcela.id))
      continue
    }
    let termeni = cuvinte(spus).filter((cuvant) => !['la', 'pe', 'din', 'parcela', 'parcele', 'solar', 'solarul'].includes(cuvant))
    if (termeni.length === 0) termeni = cuvinte(spus)
    const exacte = parcele.filter((parcela) => curat(parcela.nume_parcela ?? '') === curat(spus))
    const dupaNume = exacte.length > 0 ? exacte : parcele.filter((parcela) => areCuvintele(parcela.nume_parcela ?? '', termeni))
    const candidati =
      dupaNume.length > 0
        ? dupaNume
        : parcele.filter((parcela) => areCuvintele([parcela.nume_parcela, parcela.soi_plantat, parcela.soi, parcela.cultura, numeCulturaScrisa(parcela.cultura), parcela.tip_fruct].filter(Boolean).join(' '), termeni))
    if (candidati.length === 1) adauga([candidati[0].id])
    else if (candidati.length > 1) gasite.ambigue.push({ spus, candidati })
    else gasite.negasite.push(spus)
  }
  return gasite
}

export interface PersoanaGasita {
  id: string | null
  candidati: PersoanaDeGasit[]
}

/** După numele întreg, apoi după prenume („Alex”). */
export function potrivestePersoana(spus: string | null, persoane: readonly PersoanaDeGasit[]): PersoanaGasita {
  const termeni = cuvinte(spus ?? '').filter((cuvant) => !['la', 'lui', 'pentru', 'de', 'domnul', 'doamna', 'dl', 'dna', 'nea'].includes(cuvant))
  if (termeni.length === 0) return { id: null, candidati: [] }
  const exact = persoane.filter((persoana) => cuvinte(persoana.nume).join(' ') === termeni.join(' '))
  const candidati = exact.length > 0 ? exact : persoane.filter((persoana) => termeni.every((termen) => cuvinte(persoana.nume).includes(termen)))
  return { id: candidati.length === 1 ? candidati[0].id : null, candidati }
}
