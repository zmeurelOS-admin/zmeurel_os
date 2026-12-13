/**
 * Regulile registrului de încasări și plăți (promptul 43, §1): ce intră, la ce zi, pe ce coloană. O singură funcție,
 * `registru`, pentru ecran, PDF și Excel. Pur, testat.
 *
 * Nu intră: ce nu s-a încasat; comenzile Cadou / Consum propriu / Pierdere; cheltuielile și investițiile cu descrierea
 * „estimare…”; rândurile cu data după azi. Manopera de cules e deja o cheltuială (rândul automat al zilei): apare o
 * singură dată, ca „Manoperă cules”, în numerar.
 */
import { CATEGORIE_MANOPERA_CULES, resolveCheltuialaCategorie, resolveInvestitieCategorie } from '@/lib/financial/categories'
import { formatKg, searchKey } from '@/lib/format-ro'
import { MARCAJ_MANOPERA } from '@/lib/manopera/zi'
import { esteFelFaraBani } from '@/lib/vanzari/fara-pret'

import { inBani, incasariButasi, incasariVanzare, ziIso, type Incasare } from './incasari'
import { citesteDocumentTip, citesteMetoda, esteBanca, textDocument } from './metoda'
import type { CheltuialaRegistru, DateRegistru, IncasareJurnal, LunaRegistru, RandExclus, RandJurnal, Registru, Sume, SursaRand } from './tipuri'

export const FARA_SUME: Sume = { incasariNumerar: 0, incasariBanca: 0, platiNumerar: 0, platiBanca: 0 }
const COLOANE = ['incasariNumerar', 'incasariBanca', 'platiNumerar', 'platiBanca'] as const

/** Adună în bani, ca 0,1 + 0,2 să fie 0,3. */
export function totalSume(randuri: readonly Sume[]): Sume {
  const bani = { ...FARA_SUME }
  for (const rand of randuri) for (const coloana of COLOANE) bani[coloana] += inBani(rand[coloana])
  for (const coloana of COLOANE) bani[coloana] /= 100
  return bani
}

export const totalExclus = (randuri: readonly RandExclus[]): number => randuri.reduce((suma, rand) => suma + inBani(rand.lei), 0) / 100

/** Descrierea care începe cu „estimare” (fără majuscule, diacritice și spații). */
export const esteEstimare = (descriere: string | null | undefined): boolean => searchKey(descriere).startsWith('estimare')

const uneste = (...bucati: (string | null | undefined | false)[]) => bucati.map((bucata) => String(bucata || '').trim()).filter(Boolean).join(' · ')

/** Rândul pe zi scris din recoltări (cu cheia zilei sau, la cele vechi, cu marcajul). O manoperă scrisă de mână nu e. */
export const esteManoperaAutomata = (cheltuiala: Pick<CheltuialaRegistru, 'descriere' | 'auto_cheie'>): boolean =>
  String(cheltuiala.auto_cheie ?? '').startsWith('manopera:') || String(cheltuiala.descriere ?? '').startsWith(MARCAJ_MANOPERA)

/** „[AUTO_MANOPERA] Manoperă cules 12.06.2026 - 3 culegători, 45.50 kg total” → „Manoperă cules · 3 culegători, 45,5 kg”. */
function explicatieManopera(descriere: string | null): string {
  const match = /-\s*(\d+)\s*culeg[ăa]tori,\s*([\d.]+)\s*kg/i.exec(descriere ?? '')
  if (!match) return CATEGORIE_MANOPERA_CULES
  const nr = Number(match[1])
  return `${CATEGORIE_MANOPERA_CULES} · ${nr === 1 ? 'un culegător' : `${nr} culegători`}, ${formatKg(Number(match[2]))}`
}

interface Ciorna {
  cheie: string
  data: string
  creat: string
  sursa: SursaRand
  sursaId: string
  incasareId: string | null
  explicatie: string
  bani: number
  metodaBruta: string | null | undefined
  documentTip: string | null | undefined
  documentNr: string | null | undefined
}

function rand(ciorna: Ciorna, nr: number): RandJurnal {
  const metoda = citesteMetoda(ciorna.metodaBruta)
  const incasare = ciorna.sursa === 'vanzare' || ciorna.sursa === 'butasi'
  const coloana = incasare ? (esteBanca(metoda) ? 'incasariBanca' : 'incasariNumerar') : esteBanca(metoda) ? 'platiBanca' : 'platiNumerar'
  const documentTip = citesteDocumentTip(ciorna.documentTip)
  return {
    ...FARA_SUME,
    [coloana]: ciorna.bani / 100,
    cheie: ciorna.cheie,
    nr,
    data: ciorna.data,
    sursa: ciorna.sursa,
    sursaId: ciorna.sursaId,
    incasareId: ciorna.incasareId,
    explicatie: ciorna.explicatie,
    document: textDocument(documentTip, ciorna.documentNr),
    documentTip,
    documentNr: String(ciorna.documentNr ?? '').trim(),
    metoda,
    // Manopera se plătește în numerar (decizia din 13.12.2026): nu e „nenotată”.
    faraMetoda: metoda === null && ciorna.sursa !== 'manopera',
  }
}

function peSursa(jurnal: readonly IncasareJurnal[] | undefined): Map<string, IncasareJurnal[]> {
  const harta = new Map<string, IncasareJurnal[]>()
  for (const intrare of jurnal ?? []) {
    const lista = harta.get(intrare.sursa_id)
    if (lista) lista.push(intrare)
    else harta.set(intrare.sursa_id, [intrare])
  }
  return harta
}

function dinIncasari(incasari: readonly Incasare[], baza: { prefix: string; sursa: SursaRand; sursaId: string; explicatie: (index: number) => string }): Ciorna[] {
  return incasari.map((incasare, index) => ({
    cheie: `${baza.prefix}-${baza.sursaId}-${incasare.jurnal?.id ?? `x${index}`}`,
    data: incasare.data,
    creat: incasare.creat,
    sursa: baza.sursa,
    sursaId: baza.sursaId,
    incasareId: incasare.jurnal?.id ?? null,
    explicatie: baza.explicatie(index),
    bani: incasare.bani,
    metodaBruta: incasare.jurnal?.metoda,
    documentTip: incasare.jurnal?.document_tip,
    documentNr: incasare.jurnal?.document_nr,
  }))
}

/** „avans” pentru banii de dinaintea ultimei plăți (sau când mai e rest), „rest” pentru cea care a completat. */
function felPlata(index: number, cate: number, completa: boolean): string {
  if (completa && cate === 1) return ''
  return completa && index === cate - 1 ? 'rest' : 'avans'
}

function ciorneIncasari(date: DateRegistru): Ciorna[] {
  const clienti = new Map(date.clienti.map((client) => [client.id, client.nume_client?.trim() || 'Client']))
  const comenzi = new Map(date.comenzi.map((comanda) => [comanda.id, comanda]))
  const jurnalVanzari = peSursa(date.incasariVanzari)
  const jurnalButasi = peSursa(date.platiButasi)
  const ciorne: Ciorna[] = []

  for (const vanzare of date.vanzari) {
    const comanda = vanzare.comanda_id ? comenzi.get(vanzare.comanda_id) : undefined
    if (esteFelFaraBani(comanda?.order_kind)) continue
    const incasari = incasariVanzare(vanzare, jurnalVanzari.get(vanzare.id))
    const total = inBani((Number(vanzare.cantitate_kg) || 0) * (Number(vanzare.pret_lei_kg) || 0))
    const completa = incasari.reduce((suma, incasare) => suma + incasare.bani, 0) >= total
    const nume = (vanzare.client_id && clienti.get(vanzare.client_id)) || comanda?.client_nume_manual?.trim() || 'la poartă'
    ciorne.push(
      ...dinIncasari(incasari, {
        prefix: 'v',
        sursa: 'vanzare',
        sursaId: vanzare.id,
        explicatie: (index) => uneste(`Vânzare ${nume}`, formatKg(Number(vanzare.cantitate_kg) || 0), felPlata(index, incasari.length, completa)),
      }),
    )
  }

  for (const comanda of date.butasi) {
    const nume = (comanda.client_id && clienti.get(comanda.client_id)) || comanda.client_nume_manual
    ciorne.push(
      ...dinIncasari(incasariButasi(comanda, jurnalButasi.get(comanda.id)), {
        prefix: 'b',
        sursa: 'butasi',
        sursaId: comanda.id,
        explicatie: () => uneste('Material săditor', nume, comanda.status === 'anulata' && 'comandă anulată'),
      }),
    )
  }
  return ciorne
}

/** Registrul unui an, până la `azi` (`AAAA-LL-ZZ`). */
export function registru(date: DateRegistru, an: number, azi: string): Registru {
  const estimari: RandExclus[] = []
  const viitoare: RandExclus[] = []
  const inAn = (data: string) => data.startsWith(`${an}-`)
  const ciorne = ciorneIncasari(date).filter((ciorna) => inAn(ciorna.data))

  for (const cheltuiala of date.cheltuieli) {
    const data = ziIso(cheltuiala.data)
    if (!inAn(data)) continue
    const bani = inBani(cheltuiala.suma_lei)
    if (bani === 0) continue
    const manopera = esteManoperaAutomata(cheltuiala)
    if (esteEstimare(cheltuiala.descriere)) {
      estimari.push({ data, lei: bani / 100 })
      continue
    }
    ciorne.push({
      cheie: `c-${cheltuiala.id}`,
      data,
      creat: cheltuiala.created_at ?? '',
      sursa: manopera ? 'manopera' : 'cheltuiala',
      sursaId: cheltuiala.id,
      incasareId: null,
      explicatie: manopera
        ? explicatieManopera(cheltuiala.descriere)
        : uneste(resolveCheltuialaCategorie(cheltuiala.categorie), cheltuiala.furnizor, cheltuiala.descriere),
      bani,
      metodaBruta: cheltuiala.metoda_plata,
      documentTip: cheltuiala.document_tip,
      documentNr: cheltuiala.document_nr,
    })
  }

  for (const investitie of date.investitii) {
    const data = ziIso(investitie.data)
    if (!inAn(data)) continue
    const bani = inBani(investitie.suma_lei)
    if (bani === 0) continue
    if (esteEstimare(investitie.descriere)) {
      estimari.push({ data, lei: bani / 100 })
      continue
    }
    ciorne.push({
      cheie: `i-${investitie.id}`,
      data,
      creat: investitie.created_at ?? '',
      sursa: 'investitie',
      sursaId: investitie.id,
      incasareId: null,
      explicatie: uneste('Investiție', resolveInvestitieCategorie(investitie.categorie), investitie.furnizor, investitie.descriere),
      bani,
      metodaBruta: investitie.metoda_plata,
      documentTip: investitie.document_tip,
      documentNr: investitie.document_nr,
    })
  }

  const prezente = ciorne.filter((ciorna) => {
    if (ciorna.data <= azi) return true
    viitoare.push({ data: ciorna.data, lei: ciorna.bani / 100 })
    return false
  })
  const dupa = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
  prezente.sort((a, b) => dupa(a.data, b.data) || dupa(a.creat, b.creat) || dupa(a.cheie, b.cheie))
  const randuri = prezente.map((ciorna, index) => rand(ciorna, index + 1))

  const peLuni = new Map<string, RandJurnal[]>()
  for (const item of randuri) {
    const luna = item.data.slice(0, 7)
    const lista = peLuni.get(luna)
    if (lista) lista.push(item)
    else peLuni.set(luna, [item])
  }
  let cumulat = FARA_SUME
  const luni: LunaRegistru[] = [...peLuni].map(([luna, randuriLuna]) => {
    const total = totalSume(randuriLuna)
    cumulat = totalSume([cumulat, total])
    return { luna, randuri: randuriLuna, total, cumulat }
  })
  return { an, randuri, luni, total: cumulat, estimari, viitoare }
}

/** O lună din registru; fără operațiuni, cumulul rămâne cel de până atunci. */
export function lunaDinRegistru(reg: Registru, luna: string): LunaRegistru {
  const gasita = reg.luni.find((item) => item.luna === luna)
  if (gasita) return gasita
  const inainte = reg.luni.filter((item) => item.luna < luna).at(-1)
  return { luna, randuri: [], total: FARA_SUME, cumulat: inainte?.cumulat ?? FARA_SUME }
}

/** Același registru, doar cu luna aleasă (numerotarea și cumulul rămân ale anului). Pentru PDF și Excel. */
export function registruPeLuna(reg: Registru, luna: string): Registru {
  const aleasa = lunaDinRegistru(reg, luna)
  const inLuna = (item: RandExclus) => item.data.startsWith(luna)
  return { ...reg, randuri: aleasa.randuri, luni: [aleasa], total: aleasa.total, estimari: reg.estimari.filter(inLuna), viitoare: reg.viitoare.filter(inLuna) }
}

/** Anii cu bani notați, cel curent mereu primul, pentru alegerea anului. */
export function aniRegistru(date: DateRegistru, azi: string): number[] {
  const ani = new Set<number>([Number(azi.slice(0, 4))])
  const adauga = (data: string | null | undefined) => {
    const an = Number(ziIso(data).slice(0, 4))
    if (an >= 2000 && an <= Number(azi.slice(0, 4))) ani.add(an)
  }
  for (const ciorna of ciorneIncasari(date)) adauga(ciorna.data)
  for (const item of [...date.cheltuieli, ...date.investitii]) adauga(item.data)
  return [...ani].sort((a, b) => b - a)
}
