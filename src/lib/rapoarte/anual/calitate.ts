/**
 * Calitatea datelor din raportul anual (promptul 38-financiar, §4): ce lipsește, cu locul unde se corectează. Un raport
 * cu date lipsă spune asta, nu pare corect. Funcții pure, testate.
 */
import { verificaPret, type PraguriPret } from '@/lib/bani/pret-verificare'
import { areTarif } from '@/lib/culegatori/tarif'
import { formatKg, formatLei, formatLeiKg, round2 } from '@/lib/format-ro'
import { zileManoperaGresite, type ZiManopera } from '@/lib/manopera/zi'
import { LINK_FARA_PRET } from '@/lib/vanzari/fara-pret'

import type { RaportAnual } from './calcul'
import { categorieRaport, LUNI_SCURT_RO } from './calcul'
import { dataRoScurta, inPerioada } from './perioada'
import type { DateAnual } from './tipuri'

export type IndicatorAfectat = 'venituri' | 'cheltuieli' | 'profit' | 'kg'

export interface ProblemaDate {
  cheie: string
  titlu: string
  detaliu: string
  href: string
  actiune: string
  afecteaza: IndicatorAfectat[]
}

export interface CalitateDate {
  probleme: ProblemaDate[]
  completa: boolean
  afectati: ReadonlySet<IndicatorAfectat>
  /** Manopera care lipsește din cheltuieli (zilele cu muncă mai mare decât rândul de manoperă). */
  manoperaLipsa: number
  zileManopera: ZiManopera[]
}

export const PRAG_GRATUITE = 0.05

const numeLuna = (luna: string) => `${LUNI_SCURT_RO[Number(luna.slice(5, 7)) - 1] ?? luna} ${luna.slice(0, 4)}`

export function calitateDate(date: DateAnual, raport: RaportAnual, praguri?: PraguriPret | null): CalitateDate {
  const { perioada, indicatori } = raport
  const probleme: ProblemaDate[] = []

  if (indicatori.kgFaraPret > 0) {
    probleme.push({
      cheie: 'fara_pret',
      titlu: `${formatKg(indicatori.kgFaraPret)} vândute fără preț`,
      detaliu: 'Nu intră la venituri, la kg vândute și la prețul mediu până nu primesc prețul.',
      href: LINK_FARA_PRET,
      actiune: 'Pune prețul',
      afecteaza: ['venituri', 'profit', 'kg'],
    })
  }

  if (indicatori.kgVandute > 0 && indicatori.kgGratuite > indicatori.kgVandute * PRAG_GRATUITE) {
    const procent = Math.round((indicatori.kgGratuite / indicatori.kgVandute) * 100)
    probleme.push({
      cheie: 'gratuite',
      titlu: `${formatKg(indicatori.kgGratuite)} date fără bani (${procent}% din kg vândute)`,
      detaliu: 'Cadou, consum propriu sau pierdere. Poate fi corect; dacă au fost vânzări, au nevoie de preț.',
      href: LINK_FARA_PRET,
      actiune: 'Verifică',
      afecteaza: ['venituri', 'kg'],
    })
  }

  if (praguri && (praguri.minim > 0 || praguri.maxim > 0)) {
    const ciudate = raport.vanzari.filter((rand) => rand.stare === 'cu_pret' && verificaPret(rand.pret, praguri) !== 'ok')
    if (ciudate.length > 0) {
      probleme.push({
        cheie: 'preturi_prag',
        titlu: `${ciudate.length} ${ciudate.length === 1 ? 'vânzare' : 'vânzări'} cu preț neobișnuit`,
        detaliu: `Sub ${formatLeiKg(praguri.minim)} sau peste ${formatLeiKg(praguri.maxim)}: ${formatKg(round2(ciudate.reduce((suma, rand) => suma + rand.kg, 0)))}.`,
        href: '/vanzari',
        actiune: 'Verifică',
        afecteaza: ['venituri'],
      })
    }
  }

  const faraTarif = date.culegatori.filter((culegator) => culegator.status_activ !== false && !areTarif(culegator))
  if (faraTarif.length > 0) {
    probleme.push({
      cheie: 'culegatori_fara_tarif',
      titlu: `${faraTarif.length} ${faraTarif.length === 1 ? 'culegător activ' : 'culegători activi'} fără tarif`,
      detaliu: faraTarif
        .slice(0, 3)
        .map((culegator) => culegator.nume_prenume?.trim() || 'Fără nume')
        .join(', ') + (faraTarif.length > 3 ? ' …' : '') + '. Munca lor nu ajunge la cheltuieli.',
      href: '/culegatori',
      actiune: 'Pune tariful',
      afecteaza: ['cheltuieli', 'profit'],
    })
  }

  const recoltari = date.recoltari.filter((recoltare) => inPerioada(recoltare.data, perioada))
  const tarif0 = recoltari.filter((recoltare) => !(Number(recoltare.pret_lei_pe_kg_snapshot) > 0))
  if (tarif0.length > 0) {
    const kg = round2(tarif0.reduce((suma, r) => suma + (Number(r.kg_cal1) || 0) + (Number(r.kg_cal2) || 0), 0))
    probleme.push({
      cheie: 'recoltari_tarif_0',
      titlu: `${tarif0.length} ${tarif0.length === 1 ? 'recoltare' : 'recoltări'} cu tarif 0 (${formatKg(kg)})`,
      detaliu: 'Manopera lor de cules lipsește. Tariful nou se poate aplica și lor, din fișa culegătorului.',
      href: '/culegatori',
      actiune: 'Deschide Culegători',
      afecteaza: ['cheltuieli', 'profit'],
    })
  }

  const cheltuieli = date.cheltuieli.filter((cheltuiala) => inPerioada(cheltuiala.data, perioada))
  const zileManopera = zileManoperaGresite(recoltari, cheltuieli)
  const manoperaLipsa = round2(zileManopera.reduce((suma, zi) => suma + Math.max(0, zi.munca - zi.cheltuiala), 0))
  if (zileManopera.length > 0) {
    probleme.push({
      cheie: 'zile_manopera',
      titlu: `${zileManopera.length} ${zileManopera.length === 1 ? 'zi' : 'zile'} cu manopera de cules nepotrivită`,
      detaliu:
        zileManopera
          .slice(0, 3)
          .map((zi) =>
            zi.stare === 'fara_recoltari'
              ? `${dataRoScurta(zi.zi)}: ${formatLei(zi.cheltuiala)} fără recoltări`
              : zi.stare === 'lipsa'
                ? `${dataRoScurta(zi.zi)}: lipsește (${formatLei(zi.munca)})`
                : `${dataRoScurta(zi.zi)}: ${formatLei(zi.cheltuiala)} în loc de ${formatLei(zi.munca)}`,
          )
          .join('; ') + (zileManopera.length > 3 ? ' …' : '') + (manoperaLipsa > 0 ? `. Lipsesc ${formatLei(manoperaLipsa)}.` : '.'),
      href: '/cheltuieli',
      actiune: 'Deschide Cheltuieli',
      afecteaza: ['cheltuieli', 'profit'],
    })
  }

  if (raport.livrari.luniFaraCombustibil.length > 0) {
    const luni = raport.livrari.luniFaraCombustibil
    probleme.push({
      cheie: 'luni_fara_combustibil',
      titlu: `${luni.length} ${luni.length === 1 ? 'lună' : 'luni'} cu livrări și fără combustibil`,
      detaliu: `${luni.map(numeLuna).join(', ')}. O cheltuială recurentă pe luni o completează o dată pentru tot anul.`,
      href: '/cheltuieli',
      actiune: 'Cheltuială recurentă',
      afecteaza: ['cheltuieli', 'profit'],
    })
  }

  // Abia de când s-a cules sau s-a vândut ceva (promptul 55): prima cheltuială din ianuarie nu face datele „incomplete”.
  const inLucru = recoltari.length > 0 || raport.vanzari.length > 0
  if (inLucru && !cheltuieli.some((cheltuiala) => categorieRaport(cheltuiala) === 'Curent')) {
    probleme.push({
      cheie: 'fara_curent',
      titlu: 'Nicio cheltuială la Curent',
      detaliu: 'Dacă pompa sau frigiderul merg pe curent, suma pe an se poate împărți pe luni dintr-o cheltuială recurentă.',
      href: '/cheltuieli',
      actiune: 'Cheltuială recurentă',
      afecteaza: ['cheltuieli', 'profit'],
    })
  }

  const afectati = new Set<IndicatorAfectat>(probleme.flatMap((problema) => problema.afecteaza))
  return { probleme, completa: probleme.length === 0, afectati, manoperaLipsa, zileManopera }
}
