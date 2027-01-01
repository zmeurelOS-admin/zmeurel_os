/**
 * Fișa de desktop a unui grup de capcane (promptul 39, §1): grila detaliilor și rândurile tabelului verificărilor, din
 * datele pe care fișa le are deja (grupul, verificările, pragul, săptămânile). Funcții pure.
 */
import { cuAn } from '@/lib/format-ro'
import { ziCuDataRo, ziRelativaRo, ZiCuDataRo } from '@/lib/tratamente/zile'

import { ETICHETA_TIP_CAPCANA, capturiText, type GrupCapcane, type VerificareCapcana } from './model'
import { textPrag, type PragTip } from './prag'
import { inceputSaptamana, type SaptamanaCapturi } from './saptamani'
import { dataSchimbAtractant, dataVerificareUrmatoare } from './scadenta'

export interface ElementGrilaCapcane {
  cheie: string
  eticheta: string
  valoare: string
  lat?: 2 | 3
  ton?: 'avertizare'
}

export interface RandVerificare {
  zi: string
  data: string
  capturi: string
  /** „3, 0, 1” pe capcane; `null` la o singură capcană. */
  peCapcana: string | null
  /** Săptămâna verificării a trecut de prag. */
  pestePrag: boolean
  /** „atractant schimbat · notă”. */
  detalii: string | null
}

export function grilaGrupCapcane(input: {
  grup: GrupCapcane
  parcela: string
  prag: PragTip | null
  azi: string
}): ElementGrilaCapcane[] {
  const { grup, azi } = input
  const activ = grup.status === 'activa'
  const atractant = activ ? dataSchimbAtractant(grup) : null
  const urmatoarea = activ ? dataVerificareUrmatoare(grup) : null
  return [
    { cheie: 'parcela', eticheta: 'Parcela', valoare: input.parcela },
    { cheie: 'tip', eticheta: 'Tipul', valoare: ETICHETA_TIP_CAPCANA[grup.tip] },
    { cheie: 'bucati', eticheta: 'Capcane', valoare: String(grup.nr_bucati) },
    { cheie: 'montat', eticheta: 'Montate pe', valoare: cuAn(ZiCuDataRo(grup.data_montare), grup.data_montare, azi, '.') },
    {
      cheie: 'urmatoarea',
      eticheta: 'Următoarea verificare',
      valoare: urmatoarea ? `${cuAn(ziRelativaRo(urmatoarea, azi), urmatoarea, azi, '.')} · la ${grup.interval_verificare_zile} zile` : 'Scoase',
      ton: urmatoarea && urmatoarea < azi ? 'avertizare' : undefined,
    },
    {
      cheie: 'atractant',
      eticheta: 'Schimbul atractantului',
      valoare: atractant ? cuAn(ziRelativaRo(atractant, azi), atractant, azi, '.') : '—',
      ton: atractant && atractant <= azi ? 'avertizare' : undefined,
    },
    { cheie: 'prag', eticheta: 'Pragul', valoare: textPrag(input.prag), lat: 3 },
  ]
}

/**
 * Verificările grupului pe zile, cele mai noi întâi: totalul, capturile pe capcană, „peste prag” după săptămâna
 * zilei (aceeași regulă ca graficul).
 */
export function randuriVerificari(
  verificari: readonly VerificareCapcana[],
  saptamani: readonly SaptamanaCapturi[],
  pestePragPeSaptamana: readonly boolean[],
  /** Ziua de azi: o verificare din alt an își arată anul (promptul 56). */
  azi = '',
): RandVerificare[] {
  const peZi = new Map<string, VerificareCapcana[]>()
  for (const verificare of verificari) {
    const lista = peZi.get(verificare.data) ?? []
    lista.push(verificare)
    peZi.set(verificare.data, lista)
  }
  const pestePeStart = new Map(saptamani.map((saptamana, index) => [saptamana.start, pestePragPeSaptamana[index] === true]))
  return [...peZi.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([zi, lista]) => {
      const total = lista.reduce((suma, verificare) => suma + verificare.capturi, 0)
      const ordonate = lista.slice().sort((a, b) => (a.capcana_nr ?? 0) - (b.capcana_nr ?? 0))
      const note = lista.map((verificare) => verificare.observatii?.trim()).filter((nota): nota is string => Boolean(nota))
      const detalii = [lista.some((verificare) => verificare.atractant_schimbat) ? 'atractant schimbat' : null, ...note].filter(Boolean).join(' · ')
      return {
        zi,
        data: cuAn(ziCuDataRo(zi), zi, azi, '.'),
        capturi: capturiText(total),
        peCapcana: lista.length > 1 ? ordonate.map((verificare) => verificare.capturi).join(', ') : null,
        pestePrag: pestePeStart.get(inceputSaptamana(zi)) === true,
        detalii: detalii || null,
      }
    })
}
