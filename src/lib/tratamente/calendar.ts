/**
 * Calendarul tratamentelor (promptul 36, §A3): parcelele pe rânduri, săptămânile anului pe coloane, câte un punct pe
 * tip în fiecare celulă. Funcție pură peste jurnal (`construiesteJurnal`), testată.
 *
 * - Săptămânile (luni–duminică) merg de la prima săptămână cu o aplicare în an (cel târziu cea cu 1 martie) până la
 *   ultima (cel puțin săptămâna de azi + 4, ca să se vadă ce e planificat).
 * - Tipurile de punct: `stropire` (foliar), `sol` (fertirigare sau la sol) și `planificat` (aplicare neefectuată,
 *   oricare tip). O aplicare pe mai multe parcele apare pe fiecare.
 * - Mai multe aplicări de același tip în aceeași celulă = un punct cu număr; cheile lor (pentru deschidere) rămân.
 */
import { inceputSaptamana } from '@/lib/capcane/saptamani'
import { adaugaZile } from '@/lib/notifications/zilnice/common'

import type { RandJurnal } from './jurnal'

export type TipPunct = 'stropire' | 'sol' | 'planificat'

export const ETICHETA_PUNCT: Record<TipPunct, string> = {
  stropire: 'Stropire',
  sol: 'Fertirigare / la sol',
  planificat: 'Planificat',
}

export const ORDINE_PUNCTE: readonly TipPunct[] = ['stropire', 'sol', 'planificat']

export interface Punct {
  tip: TipPunct
  /** Cheile rândurilor din jurnal (`RandJurnal.key`), în ordinea zilelor. */
  chei: string[]
}

export interface SaptamanaCalendar {
  /** Lunea săptămânii, `YYYY-MM-DD`. */
  start: string
  curenta: boolean
}

export interface RandCalendar {
  parcelaId: string
  /** Pe fiecare săptămână (aceeași ordine ca `saptamani`), punctele din celulă, în `ORDINE_PUNCTE`. */
  celule: Punct[][]
}

export interface CalendarTratamente {
  saptamani: SaptamanaCalendar[]
  randuri: RandCalendar[]
}

export function tipPunct(rand: Pick<RandJurnal, 'stare' | 'tip'>): TipPunct {
  if (rand.stare === 'planificat') return 'planificat'
  return rand.tip === 'fertirigare' || rand.tip === 'sol' ? 'sol' : 'stropire'
}

/**
 * @param jurnal rândurile din jurnal (făcute și planificate)
 * @param ordineParcele id-urile parcelelor în ordinea din Parcele; doar parcelele cu aplicări în an apar
 */
export function calendarTratamente(jurnal: readonly RandJurnal[], { azi, an, ordineParcele }: { azi: string; an: number; ordineParcele: readonly string[] }): CalendarTratamente {
  const prefix = `${an}-`
  const dinAn = jurnal.filter((rand) => rand.zi && rand.zi.startsWith(prefix))
  const saptAzi = inceputSaptamana(azi)
  const azinAn = azi.startsWith(prefix)

  const zile = dinAn.map((rand) => rand.zi as string).sort()
  const cel1Martie = inceputSaptamana(`${an}-03-01`)
  let start = zile.length > 0 ? inceputSaptamana(zile[0]) : cel1Martie
  if (start > cel1Martie) start = cel1Martie
  let sfarsit = zile.length > 0 ? inceputSaptamana(zile[zile.length - 1]) : start
  const minim = azinAn ? adaugaZile(saptAzi, 28) : sfarsit
  if (sfarsit < minim) sfarsit = minim
  // Nu trece în anul următor (ultima săptămână începe cel târziu în decembrie).
  const ultimaPosibila = inceputSaptamana(`${an}-12-31`)
  if (sfarsit > ultimaPosibila) sfarsit = ultimaPosibila
  if (start < inceputSaptamana(`${an}-01-01`)) start = inceputSaptamana(`${an}-01-01`)

  const saptamani: SaptamanaCalendar[] = []
  for (let zi = start; zi <= sfarsit; zi = adaugaZile(zi, 7)) saptamani.push({ start: zi, curenta: zi === saptAzi })
  const indexSapt = new Map(saptamani.map((s, index) => [s.start, index]))

  const peParcela = new Map<string, Map<number, Map<TipPunct, string[]>>>()
  for (const rand of [...dinAn].sort((a, b) => (a.zi as string).localeCompare(b.zi as string))) {
    const index = indexSapt.get(inceputSaptamana(rand.zi as string))
    if (index === undefined) continue
    const tip = tipPunct(rand)
    for (const parcelaId of new Set(rand.parcelaIds)) {
      const celule = peParcela.get(parcelaId) ?? new Map<number, Map<TipPunct, string[]>>()
      const celula = celule.get(index) ?? new Map<TipPunct, string[]>()
      celula.set(tip, [...(celula.get(tip) ?? []), rand.key])
      celule.set(index, celula)
      peParcela.set(parcelaId, celule)
    }
  }

  const ordine = [...ordineParcele, ...[...peParcela.keys()].filter((id) => !ordineParcele.includes(id))]
  const randuri: RandCalendar[] = ordine
    .filter((parcelaId) => peParcela.has(parcelaId))
    .map((parcelaId) => {
      const celule = peParcela.get(parcelaId) as Map<number, Map<TipPunct, string[]>>
      return {
        parcelaId,
        celule: saptamani.map((_s, index) => {
          const celula = celule.get(index)
          if (!celula) return []
          return ORDINE_PUNCTE.filter((tip) => celula.has(tip)).map((tip) => ({ tip, chei: celula.get(tip) as string[] }))
        }),
      }
    })

  return { saptamani, randuri }
}
