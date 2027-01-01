/**
 * Profitul ESTIMAT pe parcelă (promptul 35, §6 și §8; promptul 44, §2). Vânzările nu au parcelă în bază, deci:
 *
 * - venitul estimat = kg recoltate pe parcelă × prețul mediu încasat pe kg în perioadă (aceeași regulă de venit ca
 *   Rapoartele: suma intră la `data_incasare`; vânzările la 0 lei nu intră în medie);
 * - cheltuielile directe = plata culesului din recoltările parcelei (`valoare_munca_lei`) + tratamentele din Magazie
 *   (cât a scăzut fiecare aplicare de pe parcelă × prețul mediu al produsului) + cheltuielile cu parcela pusă.
 *   Rândurile automate de manoperă și cheltuielile venite din Magazie nu primesc parcelă (s-ar număra de două ori);
 * - restul cheltuielilor din perioadă (cheltuieli − directe, cel puțin 0) stă pe rândul „Comune, neîmpărțite pe
 *   parcele”. Se împart doar când cere omul (`cuComuneImpartite`);
 * - investițiile cu parcelă se arată separat și nu scad din rezultat.
 *
 * Funcții pure, testate. Textele de mai jos (`TITLU_PROFIT_PARCELA`, `REGULA_PROFIT_PARCELA`) apar peste tot unde e
 * tabelul, ca să nu fie citit drept cifră exactă.
 */
import { formatKg, formatLei, round2 } from '@/lib/format-ro'
import { pretMediu, type MiscareStoc } from '@/lib/magazie/stoc'
import { kgPePlanta } from '@/lib/parcele/estimare'
import { esteManoperaAutomata } from '@/lib/rapoarte/registru/reguli'
import { esteParcelaActiva } from '@/lib/parcele/culturi-ferma'
import { isVanzareIncasata, vanzareTotal } from '@/lib/vanzari/incasari'

import type { InvestitieRaport } from './investitii'
import type { CheltuialaRaport, ParcelaRaport, RecoltareRaport, VanzareRaport } from './raport'
import { esteParcelaPersonala } from './raport'

export const TITLU_PROFIT_PARCELA = 'Profit pe parcelă (estimat)'
export const ETICHETA_COMUNE = 'Comune, neîmpărțite pe parcele'

export type ImpartireComune = 'nu' | 'suprafata' | 'plante'

export const ETICHETA_IMPARTIRE: Record<ImpartireComune, string> = { nu: 'Nu', suprafata: 'Suprafață', plante: 'Plante' }

const REGULA_VENIT = 'Estimat: venitul = kg recoltate pe parcelă × prețul mediu încasat pe kg în perioadă, același pentru toate culturile.'
const REGULA_DIRECTE = 'Directe = plata culesului + tratamentele din Magazie + cheltuielile cu parcela pusă.'
const REGULA_FINAL = 'Vânzările nu au parcelă în caiet, de aceea cifrele sunt aproximative. Investițiile și materialul săditor nu intră în rezultat.'

/** Regula scrisă sub tabel; propoziția despre comune spune după ce s-au împărțit. */
export function regulaProfit(impartire: ImpartireComune = 'nu'): string {
  const comune =
    impartire === 'nu'
      ? 'Restul cheltuielilor stă pe rândul „Comune, neîmpărțite pe parcele”.'
      : `Restul cheltuielilor (comune) e împărțit pe parcele după ${impartire === 'suprafata' ? 'suprafață' : 'numărul de plante'}, cum ai ales.`
  return [REGULA_VENIT, REGULA_DIRECTE, comune, REGULA_FINAL].join(' ')
}

export const REGULA_PROFIT_PARCELA = regulaProfit('nu')

/** O ieșire din Magazie cu parcela aplicării (aplicarea de tratament e câte una pe parcelă). */
export interface IesireMagazieParcela extends Pick<MiscareStoc, 'produs_id' | 'cantitate' | 'data'> {
  parcela_id: string | null
}

export interface RandProfitParcela {
  id: string
  nume: string
  kg: number
  /** Plantele sezonului (ținute minte), altfel cele de azi. */
  plante: number | null
  kgPePlanta: number | null
  /** `kgPePlanta` e socotit cu plantele de azi, nu cu cele ale anului. */
  planteDeAzi: boolean
  venit: number | null
  cules: number
  tratamente: number
  /** Cheltuielile cu parcela pusă. */
  alte: number
  directe: number
  rezultat: number | null
  /** Investițiile cu parcela pusă; informativ, nu scad din rezultat. */
  investitii: number
}

/** O parcelă care poate primi o parte din comune în perioada aceasta. */
export interface ParticipantComune {
  id: string
  nume: string
  suprafata: number | null
  plante: number | null
}

export interface ProfitPeParcele {
  /** Prețul mediu încasat pe kg în perioadă; `null` = nicio vânzare încasată (venitul nu se poate estima). */
  pretMediuKg: number | null
  /** Ce s-a încasat din vânzări în perioadă și pentru câte kg (pentru diferența față de venitul estimat). */
  incasatLei: number
  incasatKg: number
  parcele: RandProfitParcela[]
  participante: ParticipantComune[]
  /** Rândul obligatoriu „Comune, neîmpărțite pe parcele”. */
  comune: number
  totalCheltuieli: number
  /** Suma rezultatelor pe parcele − comune; `null` fără preț mediu. */
  total: number | null
}

const zi = (value: string | null | undefined) => String(value ?? '').slice(0, 10)
const inInterval = (day: string, start: string, end: string) => Boolean(day) && day >= start && day <= end
const pozitiv = (value: unknown): number | null => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Ce s-a încasat din vânzări cu ziua încasării în perioadă: lei și kg. Vânzările la 0 lei nu intră. */
export function incasariPerioada(vanzari: readonly VanzareRaport[], start: string, end: string): { lei: number; kg: number } {
  let lei = 0
  let kg = 0
  for (const vanzare of vanzari) {
    if (!isVanzareIncasata(vanzare.status_plata)) continue
    const ziua = zi(vanzare.data_incasare) || zi(vanzare.data)
    if (!inInterval(ziua, start, end)) continue
    const cantitate = Number(vanzare.cantitate_kg) || 0
    const pret = Number(vanzare.pret_lei_kg) || 0
    if (cantitate <= 0 || pret <= 0) continue
    lei += vanzareTotal({ cantitate_kg: cantitate, pret_lei_kg: pret })
    kg += cantitate
  }
  return { lei: round2(lei), kg: round2(kg) }
}

/** Prețul mediu încasat pe kg: vânzările cu ziua încasării în perioadă (suma întreagă / kg). */
export function pretMediuIncasat(vanzari: readonly VanzareRaport[], start: string, end: string): number | null {
  const { lei, kg } = incasariPerioada(vanzari, start, end)
  return kg > 0 ? round2(lei / kg) : null
}

export interface DateProfit {
  recoltari: readonly RecoltareRaport[]
  parcele: readonly ParcelaRaport[]
  vanzari: readonly VanzareRaport[]
  cheltuieli: readonly CheltuialaRaport[]
  /** Toate mișcările din Magazie (pentru prețul mediu al produselor). */
  miscariMagazie: readonly MiscareStoc[]
  /** Ieșirile din Magazie cu parcela aplicării. */
  iesiri: readonly IesireMagazieParcela[]
  investitii?: readonly InvestitieRaport[]
  /** Id-urile cheltuielilor făcute din Magazie („Am cumpărat”): ajung pe parcelă prin tratament, nu direct. */
  cheltuieliMagazie?: readonly string[]
}

export function profitPeParcele(
  input: DateProfit & {
    start: string
    end: string
    /** Plantele ținute minte pentru anul perioadei, pe parcelă. */
    planteSezon?: ReadonlyMap<string, number>
  },
): ProfitPeParcele {
  const { start, end } = input
  const incasari = incasariPerioada(input.vanzari, start, end)
  const pretKg = incasari.kg > 0 ? round2(incasari.lei / incasari.kg) : null
  const comerciale = input.parcele.filter((parcela) => !esteParcelaPersonala(parcela))
  const ids = new Set(comerciale.map((parcela) => parcela.id))
  const dinMagazie = new Set(input.cheltuieliMagazie ?? [])

  const preturi = new Map<string, number | null>()
  const pretProdus = (produsId: string) => {
    if (!preturi.has(produsId)) preturi.set(produsId, pretMediu(input.miscariMagazie.filter((miscare) => miscare.produs_id === produsId)))
    return preturi.get(produsId) ?? null
  }

  const alte = new Map<string, number>()
  let totalCheltuieli = 0
  for (const cheltuiala of input.cheltuieli) {
    if (!inInterval(zi(cheltuiala.data), start, end)) continue
    const suma = Number(cheltuiala.suma_lei) || 0
    totalCheltuieli += suma
    const parcelaId = cheltuiala.parcela_id
    if (!parcelaId || !ids.has(parcelaId) || dinMagazie.has(cheltuiala.id)) continue
    if (esteManoperaAutomata({ descriere: cheltuiala.descriere ?? null, auto_cheie: cheltuiala.auto_cheie ?? null })) continue
    alte.set(parcelaId, (alte.get(parcelaId) ?? 0) + suma)
  }
  totalCheltuieli = round2(totalCheltuieli)

  const investitii = new Map<string, number>()
  for (const investitie of input.investitii ?? []) {
    if (!investitie.parcela_id || !inInterval(zi(investitie.data), start, end)) continue
    investitii.set(investitie.parcela_id, (investitii.get(investitie.parcela_id) ?? 0) + (Number(investitie.suma_lei) || 0))
  }

  const an = Number(end.slice(0, 4))
  const toate = comerciale.map((parcela) => {
    let kg = 0
    let cules = 0
    for (const recoltare of input.recoltari) {
      if (recoltare.parcela_id !== parcela.id || !inInterval(zi(recoltare.data), start, end)) continue
      kg += (Number(recoltare.kg_cal1) || 0) + (Number(recoltare.kg_cal2) || 0)
      cules += Number(recoltare.valoare_munca_lei) || 0
    }
    let tratamente = 0
    for (const iesire of input.iesiri) {
      if (iesire.parcela_id !== parcela.id || !inInterval(zi(iesire.data), start, end)) continue
      const pret = pretProdus(iesire.produs_id)
      if (pret !== null) tratamente += Math.abs(Number(iesire.cantitate) || 0) * pret
    }
    const alteParcela = round2(alte.get(parcela.id) ?? 0)
    const venit = pretKg === null ? null : round2(kg * pretKg)
    const directe = round2(cules + tratamente + alteParcela)
    const tinute = pozitiv(input.planteSezon?.get(parcela.id))
    const plante = tinute ?? pozitiv(parcela.nr_plante)
    const rand: RandProfitParcela = {
      id: parcela.id,
      nume: parcela.nume_parcela?.trim() || 'Parcelă',
      kg: round2(kg),
      plante,
      kgPePlanta: kgPePlanta(kg, plante),
      planteDeAzi: tinute === null,
      venit,
      cules: round2(cules),
      tratamente: round2(tratamente),
      alte: alteParcela,
      directe,
      rezultat: venit === null ? null : round2(venit - directe),
      investitii: round2(investitii.get(parcela.id) ?? 0),
    }
    return { parcela, rand }
  })

  const directeToate = toate.reduce((sum, item) => sum + item.rand.directe, 0)
  const comune = round2(Math.max(0, totalCheltuieli - directeToate))
  const participante = toate
    .filter(({ parcela, rand }) => {
      const plantata = !parcela.an_plantare || parcela.an_plantare <= an
      return plantata && (esteParcelaActiva(parcela) || rand.kg > 0 || rand.directe > 0)
    })
    .map(({ parcela, rand }) => ({ id: parcela.id, nume: rand.nume, suprafata: pozitiv(parcela.suprafata_m2), plante: rand.plante }))
  const parcele = toate
    .map((item) => item.rand)
    .filter((rand) => rand.kg > 0 || rand.directe > 0 || rand.investitii > 0)
    .sort(dupaRezultat)
  return {
    pretMediuKg: pretKg,
    incasatLei: incasari.lei,
    incasatKg: incasari.kg,
    parcele,
    participante,
    comune,
    totalCheltuieli,
    total: pretKg === null ? null : round2(parcele.reduce((sum, rand) => sum + (rand.rezultat ?? 0), 0) - comune),
  }
}

const dupaRezultat = (a: RandProfitParcela, b: RandProfitParcela) =>
  (b.rezultat ?? -Infinity) - (a.rezultat ?? -Infinity) || b.kg - a.kg || a.nume.localeCompare(b.nume, 'ro')

// ─── Împărțirea comunelor (doar când cere omul) ───────────────────────────────

export interface RandCuComune extends RandProfitParcela {
  /** Partea parcelei din comune (0 când nu se împart). */
  comunePartea: number
}

export interface ProfitCuComune {
  parcele: RandCuComune[]
  /** Comunele rămase neîmpărțite. */
  comune: number
  impartit: boolean
  /** Parcelele fără suprafață / plante, care n-au primit nimic. */
  faraBaza: string[]
}

/**
 * Împarte comunele după suprafață sau plante, în bani întregi: diferența de rotunjire merge la resturile cele mai
 * mari, ca suma să iasă exact. Totalul tabelului nu se schimbă. Fără nicio bază, comunele rămân neîmpărțite.
 */
export function cuComuneImpartite(profit: ProfitPeParcele, dupa: ImpartireComune): ProfitCuComune {
  const neimpartit = { parcele: profit.parcele.map((rand) => ({ ...rand, comunePartea: 0 })), comune: profit.comune, impartit: false, faraBaza: [] as string[] }
  if (dupa === 'nu') return neimpartit
  // Nimic de împărțit (0 lei): rândul „Comune, neîmpărțite” dispare, fără parcele adăugate pe zero (promptul 55).
  if (profit.comune <= 0) return { ...neimpartit, comune: 0, impartit: true }
  const baza = (p: ParticipantComune) => (dupa === 'suprafata' ? p.suprafata : p.plante) ?? 0
  const cu = profit.participante.filter((p) => baza(p) > 0)
  const faraBaza = profit.participante.filter((p) => baza(p) <= 0).map((p) => p.nume)
  const totalBaza = cu.reduce((sum, p) => sum + baza(p), 0)
  if (totalBaza <= 0) return { ...neimpartit, faraBaza }

  const total = Math.round(profit.comune * 100)
  const parti = cu.map((p) => {
    const exact = (total * baza(p)) / totalBaza
    return { id: p.id, bani: Math.floor(exact), rest: exact - Math.floor(exact) }
  })
  let ramas = total - parti.reduce((sum, p) => sum + p.bani, 0)
  for (const parte of [...parti].sort((a, b) => b.rest - a.rest || a.id.localeCompare(b.id))) {
    if (ramas <= 0) break
    parte.bani += 1
    ramas -= 1
  }
  const peParcela = new Map(parti.map((p) => [p.id, p.bani / 100]))

  const randuri = new Map(profit.parcele.map((rand) => [rand.id, rand]))
  for (const participant of cu) {
    if (randuri.has(participant.id)) continue
    randuri.set(participant.id, randGol(participant, profit.pretMediuKg))
  }
  const parcele = [...randuri.values()]
    .map((rand) => {
      const comunePartea = peParcela.get(rand.id) ?? 0
      return { ...rand, comunePartea, rezultat: rand.rezultat === null ? null : round2(rand.rezultat - comunePartea) }
    })
    .sort(dupaRezultat)
  return { parcele, comune: 0, impartit: true, faraBaza }
}

function randGol(participant: ParticipantComune, pretKg: number | null): RandProfitParcela {
  return {
    id: participant.id,
    nume: participant.nume,
    kg: 0,
    plante: participant.plante,
    kgPePlanta: participant.plante === null ? null : 0,
    planteDeAzi: true,
    venit: pretKg === null ? null : 0,
    cules: 0,
    tratamente: 0,
    alte: 0,
    directe: 0,
    rezultat: pretKg === null ? null : 0,
    investitii: 0,
  }
}

/**
 * De ce venitul estimat diferă de cel încasat (kg culese și nevândute sau invers); `null` când diferența e sub 1 leu
 * sau venitul nu se poate estima.
 */
export function textDiferentaIncasat(profit: ProfitPeParcele): string | null {
  if (profit.pretMediuKg === null) return null
  const estimat = round2(profit.parcele.reduce((sum, rand) => sum + (rand.venit ?? 0), 0))
  const kg = round2(profit.parcele.reduce((sum, rand) => sum + rand.kg, 0))
  const diferenta = round2(estimat - profit.incasatLei)
  if (Math.abs(diferenta) < 1) return null
  return `Venitul estimat (${formatLei(estimat)}) e cu ${formatLei(Math.abs(diferenta))} ${diferenta > 0 ? 'peste' : 'sub'} cel încasat (${formatLei(profit.incasatLei)}): pe parcele ai recoltat ${formatKg(kg)}, iar banii încasați sunt pentru ${formatKg(profit.incasatKg)}.`
}

// ─── Pe ani ───────────────────────────────────────────────────────────────────

export interface PlanteSezon {
  parcela_id: string
  an: number
  nr_plante_sezon: number | null
}

export interface ProfitAn {
  an: number
  profit: ProfitPeParcele
}

/** Profitul pe o perioadă oarecare (raportul anual): până azi, cu plantele notate pentru anul în care începe. */
export function profitPerioada(
  input: DateProfit & { planteSezon?: readonly PlanteSezon[] },
  perioada: { start: string; end: string },
  azi: string,
): ProfitPeParcele {
  const an = Number(perioada.start.slice(0, 4))
  const planteSezon = new Map(
    (input.planteSezon ?? []).filter((rand) => rand.an === an && pozitiv(rand.nr_plante_sezon) !== null).map((rand) => [rand.parcela_id, Number(rand.nr_plante_sezon)]),
  )
  return profitPeParcele({ ...input, start: perioada.start, end: perioada.end > azi ? azi : perioada.end, planteSezon })
}

/**
 * Fiecare an calendaristic cu date (recoltări, vânzări încasate sau cheltuieli), cel mai nou întâi. Anul curent merge
 * până azi.
 */
export function profitPeAni(input: DateProfit & { azi: string; planteSezon?: readonly PlanteSezon[] }): ProfitAn[] {
  const ani = new Set<number>()
  const adauga = (data: string | null | undefined) => {
    const ziua = zi(data)
    if (ziua && ziua <= input.azi) ani.add(Number(ziua.slice(0, 4)))
  }
  for (const recoltare of input.recoltari) adauga(recoltare.data)
  for (const vanzare of input.vanzari) if (isVanzareIncasata(vanzare.status_plata)) adauga(zi(vanzare.data_incasare) || vanzare.data)
  for (const cheltuiala of input.cheltuieli) adauga(cheltuiala.data)

  return [...ani]
    .sort((a, b) => b - a)
    .map((an) => {
      const planteSezon = new Map(
        (input.planteSezon ?? []).filter((rand) => rand.an === an && pozitiv(rand.nr_plante_sezon) !== null).map((rand) => [rand.parcela_id, Number(rand.nr_plante_sezon)]),
      )
      const end = `${an}-12-31` > input.azi ? input.azi : `${an}-12-31`
      return { an, profit: profitPeParcele({ ...input, start: `${an}-01-01`, end, planteSezon }) }
    })
}

export interface AnParcela {
  an: number
  kg: number
  kgPePlanta: number | null
  planteDeAzi: boolean
  venit: number | null
  rezultat: number | null
  /** Schimbarea kg față de anul dinainte, în procente; `null` fără anul dinainte. */
  tendinta: number | null
}

/** Anii unei parcele, cel mai nou întâi (doar anii în care parcela apare în tabel). */
export function aniiParcelei(ani: readonly ProfitAn[], parcelaId: string): AnParcela[] {
  const peAn = new Map<number, RandProfitParcela>()
  for (const { an, profit } of ani) {
    const rand = profit.parcele.find((item) => item.id === parcelaId)
    if (rand) peAn.set(an, rand)
  }
  return [...peAn.entries()]
    .sort(([a], [b]) => b - a)
    .map(([an, rand]) => {
      const trecut = peAn.get(an - 1)?.kg ?? 0
      return {
        an,
        kg: rand.kg,
        kgPePlanta: rand.kgPePlanta,
        planteDeAzi: rand.planteDeAzi,
        venit: rand.venit,
        rezultat: rand.rezultat,
        tendinta: trecut > 0 ? Math.round(((rand.kg - trecut) / trecut) * 100) : null,
      }
    })
}

// ─── Totaluri și anii fără bani ───────────────────────────────────────────────

export interface TotalParcele {
  kg: number
  venit: number | null
  cules: number
  tratamente: number
  alte: number
  comunePartea: number
  investitii: number
}

/** Rândul de total al tabelului. Rezultatul total e `ProfitPeParcele.total`, același cu sau fără împărțire. */
export function totalParcele(parcele: readonly RandCuComune[]): TotalParcele {
  const suma = (camp: (rand: RandCuComune) => number) => round2(parcele.reduce((total, rand) => total + camp(rand), 0))
  return {
    kg: suma((rand) => rand.kg),
    venit: parcele.some((rand) => rand.venit === null) ? null : suma((rand) => rand.venit ?? 0),
    cules: suma((rand) => rand.cules),
    tratamente: suma((rand) => rand.tratamente),
    alte: suma((rand) => rand.alte),
    comunePartea: suma((rand) => rand.comunePartea),
    investitii: suma((rand) => rand.investitii),
  }
}

/**
 * Anii unei parcele doar din recoltări (operatorul: kg și kg pe plantă, fără bani). Plantele unui an sunt cele notate
 * pentru el, altfel cele de azi (`planteDeAzi`).
 */
export function aniiDinRecoltari(input: {
  recoltari: ReadonlyArray<{ data?: string | null; kg_cal1?: number | null; kg_cal2?: number | null }>
  nrPlante: number | null | undefined
  planteSezon?: readonly Pick<PlanteSezon, 'an' | 'nr_plante_sezon'>[]
  azi: string
}): AnParcela[] {
  const kgPeAn = new Map<number, number>()
  for (const recoltare of input.recoltari) {
    const data = zi(recoltare.data)
    if (!data || data > input.azi) continue
    const an = Number(data.slice(0, 4))
    kgPeAn.set(an, (kgPeAn.get(an) ?? 0) + (Number(recoltare.kg_cal1) || 0) + (Number(recoltare.kg_cal2) || 0))
  }
  return [...kgPeAn.entries()]
    .sort(([a], [b]) => b - a)
    .map(([an, brut]) => {
      const kg = round2(brut)
      const notate = pozitiv(input.planteSezon?.find((rand) => rand.an === an)?.nr_plante_sezon)
      const plante = notate ?? pozitiv(input.nrPlante)
      const trecut = kgPeAn.get(an - 1) ?? 0
      return {
        an,
        kg,
        kgPePlanta: kgPePlanta(kg, plante),
        planteDeAzi: notate === null,
        venit: null,
        rezultat: null,
        tendinta: trecut > 0 ? Math.round(((kg - trecut) / trecut) * 100) : null,
      }
    })
}

/** „↑ 12 %” / „↓ 8 %” / „la fel”, față de anul dinainte. */
export const textTendinta = (tendinta: number | null): string | null =>
  tendinta === null ? null : tendinta === 0 ? 'la fel' : `${tendinta > 0 ? '↑' : '↓'} ${Math.abs(tendinta)} %`
