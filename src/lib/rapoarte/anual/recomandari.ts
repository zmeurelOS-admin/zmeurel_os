/**
 * Recomandările raportului anual (promptul 38-financiar, §4), din reguli simple, fiecare cu impactul estimat în lei.
 * Cel mult 5, cele cu impactul cel mai mare; R8 (datele de completat) stă prima. Ton impersonal. Funcții pure.
 */
import { formatKg, formatLei, formatLeiKg, round2 } from '@/lib/format-ro'

import type { RaportAnual } from './calcul'
import { CATEGORIE_MANOPERA_CULES_RAPORT, PRAG_COMANDA_MICA_KG } from './calcul'
import type { CalitateDate } from './calitate'
import { PRAG_GRATUITE } from './calitate'

export type CodRegula = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8'

export interface Recomandare {
  cod: CodRegula
  titlu: string
  detaliu: string
  /** Regula care a declanșat-o, în cuvinte. */
  regula: string
  impactLei: number
}

export const MAX_RECOMANDARI = 5

const procent = (valoare: number) => `${Math.round(valoare * 100)}%`

export function recomandari(raport: RaportAnual, calitate: CalitateDate): Recomandare[] {
  const { indicatori, livrari, mixPreturi, fixeVariabile, categorii } = raport
  const lista: Recomandare[] = []
  const lei = (categorie: string) => categorii.find((rand) => rand.categorie === categorie)?.lei ?? 0

  // R8: datele de completat.
  if (!calitate.completa) {
    const impact = round2(indicatori.kgFaraPret * (indicatori.pretMediu ?? 0) + calitate.manoperaLipsa)
    lista.push({
      cod: 'R8',
      titlu: 'Datele completate înaintea oricărei decizii',
      detaliu: `${calitate.probleme.length} ${calitate.probleme.length === 1 ? 'problemă' : 'probleme'} în date (vezi sus). Cifrele de mai jos se schimbă după corectare.`,
      regula: 'Există date lipsă sau nepotrivite.',
      impactLei: impact,
    })
  }

  // R1: comenzi mici.
  if (livrari.procentMici !== null && livrari.procentMici > 0.3) {
    const impact = round2(livrari.comenziMici * (livrari.combustibilPeComanda ?? 0))
    lista.push({
      cod: 'R1',
      titlu: `Zile fixe de livrare și taxă de livrare sub ${PRAG_COMANDA_MICA_KG} kg`,
      detaliu: `${livrari.comenziMici} din ${livrari.comenzi} comenzi livrate (${procent(livrari.procentMici)}) au avut cel mult ${PRAG_COMANDA_MICA_KG} kg.${
        livrari.combustibilPeComanda !== null ? ` Fiecare livrare a costat în medie ${formatLei(round2(livrari.combustibilPeComanda))} combustibil.` : ''
      }`,
      regula: `Comenzile de cel mult ${PRAG_COMANDA_MICA_KG} kg depășesc 30% din comenzi.`,
      impactLei: impact,
    })
  }

  // R2: prea multe kg la prețul cel mai mic.
  const preturi = mixPreturi.filter((rand): rand is typeof rand & { pret: number } => rand.pret !== null)
  if (preturi.length >= 2 && indicatori.kgVandute > 0) {
    const ordonate = [...preturi].sort((a, b) => a.pret - b.pret)
    const cel = ordonate[0]!
    const urmator = ordonate.find((rand) => rand.pret > cel.pret)
    if (urmator && cel.kg > indicatori.kgVandute * 0.5) {
      lista.push({
        cod: 'R2',
        titlu: `Prețul de bază urcat de la ${formatLeiKg(cel.pret)} la ${formatLeiKg(urmator.pret)}`,
        detaliu: `${formatKg(cel.kg)} (${procent(cel.kg / indicatori.kgVandute)} din kg vândute) s-au vândut la prețul cel mai mic.`,
        regula: 'Peste 50% din kg vândute la cel mai mic preț din mix.',
        impactLei: round2(cel.kg * 0.5 * (urmator.pret - cel.pret)),
      })
    }
  }

  // R3: manopera de cules.
  const manopera = lei(CATEGORIE_MANOPERA_CULES_RAPORT)
  if (indicatori.venituri > 0 && manopera > indicatori.venituri * 0.3) {
    lista.push({
      cod: 'R3',
      titlu: 'Tariful pe kg și organizarea culesului revăzute',
      detaliu: `Manopera de cules a luat ${procent(manopera / indicatori.venituri)} din venituri (${formatLei(manopera)}).`,
      regula: 'Manopera de cules depășește 30% din venituri.',
      impactLei: round2(manopera - indicatori.venituri * 0.3),
    })
  }

  // R4: combustibil.
  const combustibil = lei('Combustibil')
  if (indicatori.venituri > 0 && combustibil > indicatori.venituri * 0.15) {
    lista.push({
      cod: 'R4',
      titlu: 'Livrări grupate pe zone și pe zile',
      detaliu: `Combustibilul a luat ${procent(combustibil / indicatori.venituri)} din venituri (${formatLei(combustibil)}).`,
      regula: 'Combustibilul depășește 15% din venituri.',
      impactLei: round2(combustibil * 0.3),
    })
  }

  // R5: marja mică sau prea aproape de pragul de rentabilitate.
  const contributieTotala = (fixeVariabile.contributiePeKg ?? 0) * indicatori.kgVandute
  const aproapeDePrag = fixeVariabile.pragKg !== null && indicatori.kgVandute < fixeVariabile.pragKg * 1.2
  if (indicatori.venituri > 0 && ((indicatori.marja !== null && indicatori.marja < 0.2) || aproapeDePrag)) {
    const impact = round2(Math.max(0, fixeVariabile.fixe - contributieTotala * 0.8))
    lista.push({
      cod: 'R5',
      titlu: 'Costurile fixe revăzute înaintea sezonului următor',
      detaliu: `Marja de profit a fost ${indicatori.marja !== null ? procent(indicatori.marja) : '—'}.${
        fixeVariabile.pragKg !== null ? ` Pragul de rentabilitate: ${formatKg(Math.round(fixeVariabile.pragKg))}.` : ''
      }`,
      regula: 'Marja sub 20% sau kg vândute sub 1,2 × pragul de rentabilitate.',
      impactLei: impact,
    })
  }

  // R6: bani de încasat.
  if (indicatori.venituri > 0 && indicatori.deIncasat > indicatori.venituri * 0.05) {
    lista.push({
      cod: 'R6',
      titlu: 'Banii de încasat strânși',
      detaliu: `${formatLei(indicatori.deIncasat)} din vânzări nu sunt încă încasați.`,
      regula: 'De încasat peste 5% din venituri.',
      impactLei: indicatori.deIncasat,
    })
  }

  // R7: gratuite.
  if (indicatori.kgVandute > 0 && indicatori.kgGratuite > indicatori.kgVandute * PRAG_GRATUITE) {
    lista.push({
      cod: 'R7',
      titlu: 'Kilogramele date gratuit verificate',
      detaliu: `${formatKg(indicatori.kgGratuite)} au ieșit fără bani (cadou, consum propriu, pierdere).`,
      regula: 'Gratuitele depășesc 5% din kg vândute.',
      impactLei: round2(indicatori.kgGratuite * (indicatori.pretMediu ?? 0)),
    })
  }

  const r8 = lista.filter((rand) => rand.cod === 'R8')
  const restul = lista.filter((rand) => rand.cod !== 'R8').sort((a, b) => b.impactLei - a.impactLei)
  return [...r8, ...restul].slice(0, MAX_RECOMANDARI)
}
