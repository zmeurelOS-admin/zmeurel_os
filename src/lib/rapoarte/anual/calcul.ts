/**
 * Calculele raportului anual (promptul 38-financiar, §4). Funcții pure, testate.
 *
 * Definițiile (decizia 6 din plan):
 * - **venituri** = vânzările cu preț din perioadă (cantitate × preț), pe ziua vânzării; încasat / de încasat dedesubt;
 * - vânzările „fără preț” (vânzare la 0 lei) și cele gratuite (cadou, consum propriu, pierdere, magazin la 0) **nu**
 *   intră la venituri, la kg vândute și la prețul mediu; apar separat;
 * - **cheltuieli** = `cheltuieli_diverse` din perioadă; **investițiile** separat;
 * - **profit din exploatare** = venituri − cheltuieli; **profit total** = profit din exploatare − investiții;
 * - **materialul săditor** (comenzile livrate din perioadă) **nu** intră la venituri și la profit: e un rând separat,
 *   informativ (promptul 40, §3), cu aceeași regulă ca în Bani (`butasiRevenueDate`);
 * - **variabile** = manopera de cules (rândurile automate din Recoltări) + ambalajele; restul sunt fixe.
 */
import { esteManoperaCules, resolveCheltuialaCategorie, resolveInvestitieCategorie } from '@/lib/financial/categories'
import { round2 } from '@/lib/format-ro'
import { esteFelFaraBani, starePret, type FelFaraBani } from '@/lib/vanzari/fara-pret'
import { isVanzareIncasata } from '@/lib/vanzari/incasari'
import { butasiRevenueDate } from '@/lib/vanzari-butasi/revenue'

import { inPerioada, luniPerioada } from './perioada'
import type { CheltuialaAnual, ComandaAnual, DateAnual, PerioadaAnual, VanzareAnual } from './tipuri'

const numar = (value: unknown) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}
const pozitiv = (value: unknown) => Math.max(0, numar(value))
const imparte = (a: number, b: number): number | null => (b > 0 ? a / b : null)

export const LUNI_SCURT_RO = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'noi', 'dec'] as const

// ─── Categoriile raportului ───────────────────────────────────────────────────────────────────────────────────────

export const CATEGORIE_MANOPERA_CULES_RAPORT = 'Manoperă cules'

/** Categoria din raport: cele 10 din §5, cu „Manoperă cules” (rândurile automate) separat de restul manoperei. */
export function categorieRaport(cheltuiala: Pick<CheltuialaAnual, 'categorie' | 'descriere' | 'auto_cheie'>): string {
  if (
    esteManoperaCules(cheltuiala.categorie) ||
    String(cheltuiala.descriere ?? '').startsWith('[AUTO_MANOPERA]') ||
    String(cheltuiala.auto_cheie ?? '').startsWith('manopera:')
  ) {
    return CATEGORIE_MANOPERA_CULES_RAPORT
  }
  return resolveCheltuialaCategorie(cheltuiala.categorie)
}

export const esteVariabila = (categorie: string) => categorie === CATEGORIE_MANOPERA_CULES_RAPORT || categorie === 'Ambalaje'

/** Grupele din „din 100 lei” și din prețul pe kg, în ordinea afișării. */
export const GRUPE_COST = ['manopera', 'combustibil', 'tratamente', 'ingrasaminte', 'ambalaje', 'celelalte'] as const
export type GrupaCost = (typeof GRUPE_COST)[number]

export const ETICHETA_GRUPA: Record<GrupaCost, string> = {
  manopera: 'Manopera de cules',
  combustibil: 'Combustibil',
  tratamente: 'Tratamente',
  ingrasaminte: 'Îngrășăminte',
  ambalaje: 'Ambalaje',
  celelalte: 'Celelalte cheltuieli',
}

export function grupaCost(categorie: string): GrupaCost {
  switch (categorie) {
    case CATEGORIE_MANOPERA_CULES_RAPORT:
      return 'manopera'
    case 'Combustibil':
      return 'combustibil'
    case 'Tratamente':
      return 'tratamente'
    case 'Îngrășăminte':
      return 'ingrasaminte'
    case 'Ambalaje':
      return 'ambalaje'
    default:
      return 'celelalte'
  }
}

// ─── Vânzările ────────────────────────────────────────────────────────────────────────────────────────────────────

export interface VanzareClasificata {
  vanzare: VanzareAnual
  kg: number
  pret: number
  lei: number
  stare: 'cu_pret' | 'fara_pret' | 'gratuit'
  fel: FelFaraBani | 'magazin' | null
  incasat: number
}

const felGratuit = (kind: string | null | undefined): FelFaraBani | 'magazin' => (esteFelFaraBani(kind) ? kind : 'magazin')

export function clasificaVanzari(date: Pick<DateAnual, 'vanzari' | 'comenzi'>, perioada: PerioadaAnual): VanzareClasificata[] {
  const comenzi = new Map<string, ComandaAnual>(date.comenzi.map((comanda) => [comanda.id, comanda]))
  return date.vanzari
    .filter((vanzare) => inPerioada(vanzare.data, perioada))
    .map((vanzare) => {
      const comanda = vanzare.comanda_id ? comenzi.get(vanzare.comanda_id) : undefined
      const stare = starePret({ pretLeiKg: vanzare.pret_lei_kg, orderKind: comanda?.order_kind, dataOrigin: comanda?.data_origin })
      const kg = pozitiv(vanzare.cantitate_kg)
      const pret = pozitiv(vanzare.pret_lei_kg)
      const lei = stare === 'cu_pret' ? round2(kg * pret) : 0
      const partial = Math.min(lei, pozitiv(vanzare.suma_incasata_partial_lei))
      return {
        vanzare,
        kg,
        pret,
        lei,
        stare,
        fel: stare === 'gratuit' ? felGratuit(comanda?.order_kind) : null,
        incasat: isVanzareIncasata(vanzare.status_plata) ? lei : round2(partial),
      }
    })
}

// ─── Rezultatul ───────────────────────────────────────────────────────────────────────────────────────────────────

export interface Indicatori {
  venituri: number
  incasat: number
  deIncasat: number
  cheltuieli: number
  investitii: number
  profitExploatare: number
  profitTotal: number
  /** Profit din exploatare / venituri (0–1), `null` fără venituri. */
  marja: number | null
  kgRecoltate: number
  kgVandute: number
  kgFaraPret: number
  kgGratuite: number
  gratuitePeFel: Record<FelFaraBani | 'magazin', number>
  pretMediu: number | null
  costPeKg: number | null
  costTotalPeKg: number | null
  profitPeKg: number | null
  numarVanzari: number
}

export interface LunaAnual {
  luna: string
  eticheta: string
  venituri: number
  cheltuieli: number
  profit: number
}

export interface PretMix {
  /** `null` = „alte prețuri”. */
  pret: number | null
  kg: number
  lei: number
  procentKg: number
}

export interface TipClientRand {
  tip: string
  eticheta: string
  lei: number
  procent: number
}

export interface PeTipClient {
  suficient: boolean
  /** Ce parte din venituri are un client cu tip (0–1). */
  acoperire: number
  randuri: TipClientRand[]
}

export interface GrupaDin100 {
  grupa: GrupaCost | 'profit'
  eticheta: string
  lei: number
  /** Lei din fiecare 100 lei de venituri. */
  din100: number
}

export interface CategorieRand {
  categorie: string
  lei: number
  procentVenituri: number | null
  leiPeKg: number | null
  variabila: boolean
}

export interface FixeVariabile {
  variabile: number
  fixe: number
  variabilePeKg: number | null
  contributiePeKg: number | null
  /** Kg de vândut ca să acoperi costurile fixe; `null` fără contribuție pozitivă. */
  pragKg: number | null
  /** Pragul ca parte din kg vândute (0–…). */
  pragProcent: number | null
}

export interface PretPeKgRand {
  grupa: GrupaCost | 'profit'
  eticheta: string
  leiPeKg: number
}

export interface Livrari {
  comenzi: number
  zile: number
  kg: number
  comandaMedieKg: number | null
  comenziMici: number
  procentMici: number | null
  /** Combustibilul din lunile cu livrări / comenzile din acele luni. */
  combustibilPeComanda: number | null
  luniFaraCombustibil: string[]
}

/** Materialul săditor livrat în perioadă: informativ, în afara veniturilor și a profitului. */
export interface MaterialSaditor {
  lei: number
  comenzi: number
}

export const PRAG_COMANDA_MICA_KG = 3

const CLIENT_TIP_ETICHETA: Record<string, string> = { standard: 'Persoane', patiserie: 'Patiserii', magazin: 'Magazine' }

export interface RaportAnual {
  perioada: PerioadaAnual
  indicatori: Indicatori
  luni: LunaAnual[]
  mixPreturi: PretMix[]
  peTipClient: PeTipClient
  din100: GrupaDin100[]
  categorii: CategorieRand[]
  investitiiPeCategorii: { categorie: string; lei: number }[]
  fixeVariabile: FixeVariabile
  pretPeKg: PretPeKgRand[]
  livrari: Livrari
  /** `null` = ferma n-a vândut niciodată material săditor (rândul nu apare). */
  materialSaditor: MaterialSaditor | null
  vanzari: VanzareClasificata[]
}

export function calculeazaMaterialSaditor(butasi: DateAnual['butasi'], perioada: PerioadaAnual): MaterialSaditor | null {
  if (!butasi?.some((comanda) => butasiRevenueDate(comanda))) return null
  const livrate = butasi.filter((comanda) => inPerioada(butasiRevenueDate(comanda), perioada))
  return { lei: round2(livrate.reduce((suma, comanda) => suma + pozitiv(comanda.total_lei), 0)), comenzi: livrate.length }
}

export function calculeazaRaport(date: DateAnual, perioada: PerioadaAnual): RaportAnual {
  const vanzari = clasificaVanzari(date, perioada)
  const cuPret = vanzari.filter((rand) => rand.stare === 'cu_pret')
  const venituri = round2(cuPret.reduce((suma, rand) => suma + rand.lei, 0))
  const incasat = round2(cuPret.reduce((suma, rand) => suma + rand.incasat, 0))
  const kgVandute = round2(cuPret.reduce((suma, rand) => suma + rand.kg, 0))
  const kgFaraPret = round2(vanzari.filter((rand) => rand.stare === 'fara_pret').reduce((suma, rand) => suma + rand.kg, 0))
  const gratuitePeFel: Record<FelFaraBani | 'magazin', number> = { cadou: 0, consum_propriu: 0, pierdere: 0, magazin: 0 }
  for (const rand of vanzari) if (rand.stare === 'gratuit' && rand.fel) gratuitePeFel[rand.fel] = round2(gratuitePeFel[rand.fel] + rand.kg)
  const kgGratuite = round2(Object.values(gratuitePeFel).reduce((suma, kg) => suma + kg, 0))

  const cheltuieliPerioada = date.cheltuieli
    .filter((cheltuiala) => inPerioada(cheltuiala.data, perioada))
    .map((cheltuiala) => ({ ...cheltuiala, categorieRaport: categorieRaport(cheltuiala), lei: numar(cheltuiala.suma_lei) }))
  const cheltuieli = round2(cheltuieliPerioada.reduce((suma, rand) => suma + rand.lei, 0))
  const investitiiPerioada = date.investitii.filter((investitie) => inPerioada(investitie.data, perioada))
  const investitii = round2(investitiiPerioada.reduce((suma, rand) => suma + numar(rand.suma_lei), 0))
  const kgRecoltate = round2(
    date.recoltari.filter((recoltare) => inPerioada(recoltare.data, perioada)).reduce((suma, r) => suma + pozitiv(r.kg_cal1) + pozitiv(r.kg_cal2), 0),
  )

  const profitExploatare = round2(venituri - cheltuieli)
  const profitTotal = round2(profitExploatare - investitii)
  const indicatori: Indicatori = {
    venituri,
    incasat,
    deIncasat: round2(venituri - incasat),
    cheltuieli,
    investitii,
    profitExploatare,
    profitTotal,
    marja: imparte(profitExploatare, venituri),
    kgRecoltate,
    kgVandute,
    kgFaraPret,
    kgGratuite,
    gratuitePeFel,
    pretMediu: imparte(venituri, kgVandute),
    costPeKg: imparte(cheltuieli, kgVandute),
    costTotalPeKg: imparte(cheltuieli + investitii, kgVandute),
    profitPeKg: imparte(profitExploatare, kgVandute),
    numarVanzari: cuPret.length,
  }

  // Pe luni.
  const luni = luniPerioada(perioada).map((luna) => {
    const v = round2(cuPret.filter((rand) => rand.vanzare.data.startsWith(luna)).reduce((suma, rand) => suma + rand.lei, 0))
    const c = round2(cheltuieliPerioada.filter((rand) => rand.data.startsWith(luna)).reduce((suma, rand) => suma + rand.lei, 0))
    return { luna, eticheta: LUNI_SCURT_RO[Number(luna.slice(5, 7)) - 1] ?? luna, venituri: v, cheltuieli: c, profit: round2(v - c) }
  })

  // Mixul de prețuri: cele 3 prețuri cu cele mai multe kg + „alte prețuri”.
  const pePret = new Map<number, { kg: number; lei: number }>()
  for (const rand of cuPret) {
    const pret = round2(rand.pret)
    const curent = pePret.get(pret) ?? { kg: 0, lei: 0 }
    pePret.set(pret, { kg: round2(curent.kg + rand.kg), lei: round2(curent.lei + rand.lei) })
  }
  const preturi = [...pePret.entries()].sort((a, b) => b[1].kg - a[1].kg || b[0] - a[0])
  const mixPreturi: PretMix[] = preturi.slice(0, 3).map(([pret, valoare]) => ({ pret, ...valoare, procentKg: imparte(valoare.kg, kgVandute) ?? 0 }))
  const alte = preturi.slice(3)
  if (alte.length > 0) {
    const kg = round2(alte.reduce((suma, [, valoare]) => suma + valoare.kg, 0))
    mixPreturi.push({ pret: null, kg, lei: round2(alte.reduce((suma, [, valoare]) => suma + valoare.lei, 0)), procentKg: imparte(kg, kgVandute) ?? 0 })
  }

  // Pe tip de client: doar dacă cel puțin 80% din venituri au clientul cu tip.
  const tipClient = new Map(date.clienti.map((client) => [client.id, client.tip]))
  const peTip = new Map<string, number>()
  let cuTip = 0
  for (const rand of cuPret) {
    const tip = rand.vanzare.client_id ? tipClient.get(rand.vanzare.client_id) : null
    if (!tip) continue
    cuTip += rand.lei
    peTip.set(tip, round2((peTip.get(tip) ?? 0) + rand.lei))
  }
  const acoperire = imparte(cuTip, venituri) ?? 0
  const peTipClient: PeTipClient = {
    suficient: venituri > 0 && acoperire >= 0.8,
    acoperire,
    randuri: [...peTip.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([tip, lei]) => ({ tip, eticheta: CLIENT_TIP_ETICHETA[tip] ?? tip, lei, procent: imparte(lei, venituri) ?? 0 })),
  }

  // Cheltuielile pe categorii.
  const peCategorie = new Map<string, number>()
  for (const rand of cheltuieliPerioada) peCategorie.set(rand.categorieRaport, round2((peCategorie.get(rand.categorieRaport) ?? 0) + rand.lei))
  const categorii: CategorieRand[] = [...peCategorie.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([categorie, lei]) => ({
      categorie,
      lei,
      procentVenituri: imparte(lei, venituri),
      leiPeKg: imparte(lei, kgVandute),
      variabila: esteVariabila(categorie),
    }))
  const peInvestitie = new Map<string, number>()
  for (const rand of investitiiPerioada) {
    const categorie = resolveInvestitieCategorie(rand.categorie)
    peInvestitie.set(categorie, round2((peInvestitie.get(categorie) ?? 0) + numar(rand.suma_lei)))
  }

  // „Din 100 lei” și prețul pe kg.
  const peGrupa = new Map<GrupaCost, number>(GRUPE_COST.map((grupa) => [grupa, 0]))
  for (const rand of categorii) peGrupa.set(grupaCost(rand.categorie), round2((peGrupa.get(grupaCost(rand.categorie)) ?? 0) + rand.lei))
  const din100: GrupaDin100[] = [
    ...GRUPE_COST.map((grupa) => ({
      grupa,
      eticheta: ETICHETA_GRUPA[grupa],
      lei: peGrupa.get(grupa) ?? 0,
      din100: venituri > 0 ? ((peGrupa.get(grupa) ?? 0) / venituri) * 100 : 0,
    })),
    { grupa: 'profit' as const, eticheta: profitExploatare >= 0 ? 'Profit' : 'Pierdere', lei: profitExploatare, din100: venituri > 0 ? (profitExploatare / venituri) * 100 : 0 },
  ]
  const pretPeKg: PretPeKgRand[] =
    kgVandute > 0
      ? din100.map((rand) => ({ grupa: rand.grupa, eticheta: rand.eticheta, leiPeKg: rand.lei / kgVandute }))
      : []

  // Fixe și variabile.
  const variabile = round2(categorii.filter((rand) => rand.variabila).reduce((suma, rand) => suma + rand.lei, 0))
  const fixe = round2(cheltuieli - variabile)
  const variabilePeKg = imparte(variabile, kgVandute)
  const contributiePeKg = indicatori.pretMediu !== null && variabilePeKg !== null ? indicatori.pretMediu - variabilePeKg : null
  const pragKg = contributiePeKg !== null && contributiePeKg > 0 ? fixe / contributiePeKg : null
  const fixeVariabile: FixeVariabile = {
    variabile,
    fixe,
    variabilePeKg,
    contributiePeKg,
    pragKg,
    pragProcent: pragKg !== null ? imparte(pragKg, kgVandute) : null,
  }

  return {
    perioada,
    indicatori,
    luni,
    mixPreturi,
    peTipClient,
    din100,
    categorii,
    investitiiPeCategorii: [...peInvestitie.entries()].sort((a, b) => b[1] - a[1]).map(([categorie, lei]) => ({ categorie, lei })),
    fixeVariabile,
    pretPeKg,
    livrari: calculeazaLivrari(date.comenzi, cheltuieliPerioada, perioada),
    materialSaditor: calculeazaMaterialSaditor(date.butasi, perioada),
    vanzari,
  }
}

/** Livrările de vânzare din perioadă și combustibilul estimat pe comandă. */
export function calculeazaLivrari(
  comenzi: readonly ComandaAnual[],
  cheltuieli: readonly (CheltuialaAnual & { categorieRaport?: string })[],
  perioada: PerioadaAnual,
): Livrari {
  const livrate = comenzi
    .filter((comanda) => comanda.status === 'livrata' && !esteFelFaraBani(comanda.order_kind))
    .map((comanda) => ({ comanda, zi: String(comanda.data_livrare ?? comanda.data_comanda ?? '').slice(0, 10), kg: pozitiv(comanda.cantitate_kg) }))
    .filter((rand) => inPerioada(rand.zi, perioada))
  const kg = round2(livrate.reduce((suma, rand) => suma + rand.kg, 0))
  const mici = livrate.filter((rand) => rand.kg > 0 && rand.kg <= PRAG_COMANDA_MICA_KG).length
  const luniCuLivrari = new Map<string, number>()
  for (const rand of livrate) luniCuLivrari.set(rand.zi.slice(0, 7), (luniCuLivrari.get(rand.zi.slice(0, 7)) ?? 0) + 1)
  const combustibilPeLuna = new Map<string, number>()
  for (const cheltuiala of cheltuieli) {
    const categorie = cheltuiala.categorieRaport ?? categorieRaport(cheltuiala)
    if (categorie !== 'Combustibil') continue
    const luna = cheltuiala.data.slice(0, 7)
    combustibilPeLuna.set(luna, round2((combustibilPeLuna.get(luna) ?? 0) + numar(cheltuiala.suma_lei)))
  }
  let combustibil = 0
  let comenziCuLuna = 0
  const luniFaraCombustibil: string[] = []
  for (const [luna, numarComenzi] of [...luniCuLivrari.entries()].sort()) {
    const lei = combustibilPeLuna.get(luna) ?? 0
    if (lei <= 0) luniFaraCombustibil.push(luna)
    combustibil += lei
    comenziCuLuna += numarComenzi
  }
  return {
    comenzi: livrate.length,
    zile: new Set(livrate.map((rand) => rand.zi)).size,
    kg,
    comandaMedieKg: imparte(kg, livrate.length),
    comenziMici: mici,
    procentMici: imparte(mici, livrate.length),
    combustibilPeComanda: luniFaraCombustibil.length === luniCuLivrari.size ? null : imparte(combustibil, comenziCuLuna),
    luniFaraCombustibil,
  }
}
