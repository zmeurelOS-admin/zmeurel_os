/**
 * Fișa de desktop a parcelei (promptul 39, §1): grila detaliilor, stadiul pe lăstari și jurnalul ca rânduri de
 * tabel, din datele pe care fișa le are deja (parcela, stadiul curent, sezonul, jurnalul, profitul). Funcții pure.
 */
import type { Cohorta } from '@/lib/parcele/configurare-sezon'
import type { StadiuCod } from '@/lib/parcele/stadii-canonic'
import { formatLei, formatNumber } from '@/lib/format-ro'
import { eticheta } from '@/lib/plan/model'
import { cuAn } from '@/lib/format-ro'
import { ziCuDataRo } from '@/lib/tratamente/zile'

import { culturaSoi, formatPlante, formatSuprafata, type ParcelaCard } from './card'
import type { ZiJurnal } from './jurnal-parcela'
import { ETICHETA_MOD_LASTARI, etichetaLastar, type ModLastari } from './lastari'
import type { SezonParcela } from './sezon-parcela'

export interface ElementGrilaParcela {
  cheie: string
  eticheta: string
  valoare: string
  /** Textul lung, în `title` (detaliul profitului). */
  titlu?: string
  lat?: 2 | 3
  ton?: 'avertizare' | 'pericol' | 'succes'
  ascuns?: boolean
}

export interface ProfitFisa {
  /** `null` = nu se poate estima (nicio vânzare încasată). */
  rezultat: number | null
  kg: number
  venit: number | null
  cules: number
  tratamente: number
  /** Cheltuielile cu parcela pusă (promptul 44). */
  alte?: number
  comune: number
  an: number
}

export interface RandLastar {
  cheie: string
  lastar: string
  stadiu: string
  din: string
}

export interface RandJurnalParcela {
  cheie: string
  data: string
  ce: string
  detalii: string
}

/** Detaliul profitului: în `title` pe celula din grilă (fișa încape la 1440 × 900); tot calculul e în Bani și rapoarte. */
export function detaliuProfit(profit: ProfitFisa): string {
  return [
    `Recoltat ${formatNumber(profit.kg)} kg`,
    `venit estimat ${profit.venit !== null ? formatLei(profit.venit) : 'nu se poate estima'}`,
    `plata culesului − ${formatLei(profit.cules)}`,
    `tratamente (Magazia) − ${formatLei(profit.tratamente)}`,
    ...(profit.alte ? [`alte directe − ${formatLei(profit.alte)}`] : []),
    `cheltuielile comune (${formatLei(profit.comune)} în ${profit.an}) nu sunt împărțite pe parcele`,
  ].join(' · ')
}

export function grilaParcela(input: {
  parcela: ParcelaCard
  stadiuText: string | null
  /** „Notat azi”, „acum 4 zile” (`actualizat` din fișă). */
  stadiuNotat: string
  mod: ModLastari | null
  modDisponibil: boolean
  sezon: SezonParcela | null
  personala: boolean
  azi: string
  /** `undefined` = nu se arată (operator, personală); `null` = se calculează sau n-a mers. */
  profit?: ProfitFisa | null
  profitSeIncarca?: boolean
  /** Citirea profitului a picat. Fără eroare și fără cifre, anul n-are încă nimic (promptul 55). */
  profitEroare?: boolean
  /** Producția estimată (promptul 44); `undefined` = nu se arată. */
  estimare?: { valoare: string; titlu?: string } | null
}): ElementGrilaParcela[] {
  const { sezon, azi } = input
  const an = azi.slice(0, 4)
  const elemente: ElementGrilaParcela[] = [
    { cheie: 'cultura', eticheta: 'Cultura și soiul', valoare: culturaSoi(input.parcela) ?? '—' },
    {
      cheie: 'plante',
      eticheta: 'Plante și suprafața',
      valoare: [formatPlante(input.parcela.nr_plante), formatSuprafata(input.parcela.suprafata_m2)].filter(Boolean).join(' · ') || '—',
    },
    {
      cheie: 'lastari',
      eticheta: 'Lăstarii',
      valoare: input.mod && input.modDisponibil ? ETICHETA_MOD_LASTARI[input.mod].titlu : '—',
      ascuns: !(input.mod && input.modDisponibil),
    },
    { cheie: 'stadiu', eticheta: 'Stadiul acum', valoare: `${input.stadiuText ?? 'Fără stadiu notat'} · ${input.stadiuNotat.toLocaleLowerCase('ro-RO')}`, lat: 2 },
    { cheie: 'kg', eticheta: input.personala ? 'Recoltat (personal)' : `Recoltat ${an}`, valoare: sezon ? `${formatNumber(sezon.kg, 0)} kg` : '—' },
    { cheie: 'planta', eticheta: 'Pe plantă', valoare: sezon && sezon.kgPePlanta !== null ? `${formatNumber(sezon.kgPePlanta)} kg` : '—' },
    {
      cheie: 'tratamente',
      eticheta: `Tratamente ${an}`,
      valoare: sezon ? `${sezon.tratamente}${sezon.ultimaFertirigare ? ` · ultima fertirigare ${ziCuDataRo(sezon.ultimaFertirigare)}` : ''}` : '—',
    },
  ]
  if (input.estimare) {
    elemente.push({ cheie: 'estimare', eticheta: `Estimat ${an}`, valoare: input.estimare.valoare, titlu: input.estimare.titlu })
  }
  if (input.profit !== undefined) {
    const profit = input.profit
    elemente.push({
      cheie: 'profit',
      eticheta: `Profit estimat ${an}`,
      valoare: input.profitSeIncarca ? 'se calculează…' : !profit ? (input.profitEroare ? 'nu s-a putut calcula' : `încă nimic în ${an}`) : profit.rezultat !== null ? formatLei(profit.rezultat) : 'nu se poate estima',
      titlu: profit ? detaliuProfit(profit) : undefined,
      ton: profit && profit.rezultat !== null ? (profit.rezultat < 0 ? 'pericol' : 'succes') : undefined,
    })
  }
  // Cu estimarea și profitul, „Pe plantă” intră în celula recoltatului: grila rămâne pe trei rânduri și fișa încape.
  if (input.estimare && input.profit !== undefined) {
    const pePlanta = sezon && sezon.kgPePlanta !== null ? `${formatNumber(sezon.kgPePlanta)} kg/plantă` : null
    return elemente
      .filter((element) => element.cheie !== 'planta')
      .map((element) => (element.cheie === 'kg' && pePlanta ? { ...element, valoare: `${element.valoare} · ${pePlanta}` } : element))
  }
  return elemente
}

/** Stadiul pe fiecare lăstar (doar când parcela are lăstari: zmeură / mur cu mod de lucru). */
export function randuriLastari(
  peLastari: ReadonlyArray<{ lastar: Cohorta | null; stadiu: StadiuCod | null; zi: string | null }>,
  culturaTip: string | null,
): RandLastar[] {
  if (!peLastari.some((rand) => rand.lastar)) return []
  return peLastari.map((rand, index) => ({
    cheie: rand.lastar ?? String(index),
    lastar: rand.lastar ? etichetaLastar(rand.lastar, 'scurt') : 'Parcela',
    stadiu: rand.stadiu ? eticheta(rand.stadiu, culturaTip, rand.lastar) : 'fără stadiu',
    din: rand.zi ? ziCuDataRo(rand.zi) : '—',
  }))
}

/** Jurnalul pe zile ca rânduri (cele mai noi întâi), cu data pe fiecare rând. */
export function randuriJurnalParcela(zile: readonly ZiJurnal[], azi: string): RandJurnalParcela[] {
  return zile.flatMap((zi) =>
    zi.intrari.map((intrare) => ({
      cheie: intrare.key,
      data: cuAn(ziCuDataRo(zi.zi), zi.zi, azi, '.'),
      ce: intrare.titlu,
      detalii: intrare.detaliu ?? '—',
    })),
  )
}
