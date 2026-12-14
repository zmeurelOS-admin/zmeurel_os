/**
 * Ce se întâmplă cu fiecare propunere din frază (promptul 45, §2.3): ce s-a potrivit, ce lipsește, ce bani trebuie
 * confirmați și ce se salvează. Funcții pure; nimic nu se scrie de aici.
 *
 * Regula banilor: un preț sau o sumă pe care omul n-a spus-o limpede rămâne „De completat” până la „Prețul e corect” /
 * „Suma e corectă”. Confirmarea ține de cifrele arătate: la altă cantitate, alt preț sau alt client se cere din nou.
 */
import { potrivesteProdus } from '@/lib/factura/potrivire'
import { textSigur, verificaPret, type PraguriPret } from '@/lib/bani/pret-verificare'
import type { CategorieCheltuiala } from '@/lib/financial/categories'
import { formatKg, formatLei, formatLeiKg, round2 } from '@/lib/format-ro'
import { ETICHETA_LUCRARE, type TipLucrare } from '@/lib/lucrari/tipuri'
import type { CiornaLucrare } from '@/lib/lucrari/formular'
import { getParcelaCropRows } from '@/lib/parcele/crop-config'
import { idDerivat } from '@/lib/plan/formular'
import { pretPentruClient, type PretStandard } from '@/lib/pret-standard'
import { volumPropus } from '@/lib/tratamente/doze'
import { ceLipseste, produsDinCatalog, type CiornaTratament, type ParcelaFormular, type ProdusCiorna } from '@/lib/tratamente/formular'
import type { ProdusCatalog } from '@/lib/tratamente/model'

import { potrivesteParcele, potrivestePersoana, type ParcelaAmbigua, type ParcelaDeGasit, type PersoanaDeGasit } from './potrivire'
import type { Propunere } from './schema'
import { contineNumarul, curat, spunePeKg, spuneTotal } from './text'

export type FelScris = 'recoltare' | 'comanda' | 'vanzare' | 'tratament' | 'cheltuiala' | 'lucrare'

export const ETICHETA_FEL: Record<FelScris | 'necunoscut', string> = {
  recoltare: 'Recoltare',
  comanda: 'Comandă',
  vanzare: 'Vânzare',
  tratament: 'Tratament',
  cheltuiala: 'Cheltuială',
  lucrare: 'Lucrare',
  necunoscut: 'N-am înțeles',
}

/** Ordinea salvării: recoltările fac stocul, apoi ce îl scade, apoi restul. */
export const ORDINE_SALVARE: readonly FelScris[] = ['recoltare', 'comanda', 'vanzare', 'tratament', 'cheltuiala', 'lucrare']

export interface Alegeri {
  /** Ce parcelă a ales omul pentru un nume care se potrivea cu mai multe: „maravilla” → id. */
  parcele?: Record<string, string>
  persoana?: string | 'fara'
  plata?: 'cash' | 'transfer' | 'neplatit'
  /** „A fost azi”, la o vânzare spusă cu altă zi. */
  azi?: boolean
  pretFel?: 'pe_kg' | 'total'
  /** Semnătura banilor confirmați. */
  confirmat?: string
}

export interface RandPropunere {
  poz: number
  citit: Propunere
  alegeri: Alegeri
  scos: boolean
  salvat: boolean
  eroare: string | null
}

export interface ParcelaPropunere extends ParcelaDeGasit, ParcelaFormular {
  rol?: string | null
  observatii?: string | null
  nr_plante: number | null
}

export interface ContextPropuneri {
  azi: string
  fraza: string
  parcele: readonly ParcelaPropunere[]
  culegatori: ReadonlyArray<{ id: string; nume_prenume: string | null; tarif_lei_kg: number | null; status_activ?: boolean | null }>
  clienti: ReadonlyArray<{ id: string; nume_client: string; pret_negociat_lei_kg?: number | null; telefon?: string | null; adresa?: string | null }>
  catalog: readonly ProdusCatalog[]
  pretStandard: PretStandard | null
  praguri: PraguriPret
  /** Câte culturi are ferma: la mai multe, comanda și vânzarea se completează în formular. */
  culturi: number
  /** Parcelele în pauză într-o zi (recoltarea cere motiv, deci trece prin formular). */
  parceleInPauza: (zi: string) => ReadonlySet<string>
  /** Tratamentul are avertismente (maxim pe sezon, interval): se vede în formular. */
  areAvertismente: (ciorna: CiornaTratament, zi: string) => boolean
  drepturi: Record<FelScris, boolean>
}

export type CodLipsa =
  | 'parcela'
  | 'culegator'
  | 'client'
  | 'kg'
  | 'data'
  | 'azi'
  | 'tarif'
  | 'cultura'
  | 'pauza'
  | 'plata'
  | 'pret'
  | 'pret_fel'
  | 'confirma'
  | 'suma'
  | 'produs'
  | 'doza'
  | 'avertisment'
  | 'lucrare'

export interface Lipsa {
  cod: CodLipsa
  text: string
}

export interface OptiunePret {
  fel: 'pe_kg' | 'total'
  pret: number
  total: number
  semnatura: string
}

export interface Confirmare {
  buton: 'Prețul e corect' | 'Suma e corectă'
  text: string
  semnatura: string
  confirmata: boolean
}

export interface Evaluare {
  fel: FelScris | 'necunoscut'
  drept: boolean
  data: string | null
  parcelaIds: string[]
  ambigue: ParcelaAmbigua[]
  persoana: { id: string | null; nume: string; candidati: PersoanaDeGasit[] }
  kg: number | null
  pret: number | null
  total: number | null
  suma: number | null
  categorie: CategorieCheltuiala | null
  plata: 'cash' | 'transfer' | 'neplatit' | null
  confirmare: Confirmare | null
  optiuniPret: OptiunePret[]
  ciorna: CiornaTratament | null
  lucrare: CiornaLucrare | null
  lipsa: Lipsa[]
  gata: boolean
}

const ZI = /^\d{4}-\d{2}-\d{2}$/
const ziValida = (data: string | null): string | null => {
  if (!data || !ZI.test(data)) return null
  const zi = new Date(`${data}T12:00:00Z`)
  return Number.isNaN(zi.getTime()) || zi.toISOString().slice(0, 10) !== data ? null : data
}

const pozitiv = (value: number | null | undefined): number | null => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null)

export const cheiaRandului = (cheieLista: string, poz: number) => idDerivat(cheieLista, poz)

/** Cheia lucrării pe o parcelă, din cheia rândului: aceeași din listă și din formular. */
export const cheieParcela = (cheie: string, parcelaId: string) => idDerivat(cheie, parseInt(parcelaId.replace(/-/g, '').slice(-8), 16) || 0)

function categorieDinText(text: string): CategorieCheltuiala {
  const t = curat(text)
  if (/motorin|benzin|combustibil|adblue/.test(t)) return 'Combustibil'
  if (/ingrasam|\bnpk\b|fertiliz|gunoi|compost/.test(t)) return 'Îngrășăminte'
  if (/tratament|fungicid|insecticid|erbicid|acaricid|pesticid|substant/.test(t)) return 'Tratamente'
  if (/caserol|ladit|\blazi\b|cutii|ambalaj|pungi/.test(t)) return 'Ambalaje'
  if (/\bcurent\b|electric/.test(t)) return 'Curent'
  if (/manoper|zilier|salari/.test(t)) return 'Manoperă'
  if (/tractor|\barat\b|frezat|lucrar\w* mecanic/.test(t)) return 'Lucrări mecanizate'
  if (/reparat|piese|consumabil|furtun|sarma|sfoara/.test(t)) return 'Reparații și consumabile'
  if (/taxa|impozit|abonament|contabil|asigurar/.test(t)) return 'Taxe și servicii'
  return 'Altele'
}

function tipLucrare(text: string): TipLucrare {
  const t = curat(text)
  if (/\btaia|\btaie/.test(t)) return 'taiere'
  if (/palis/.test(t)) return 'palisare'
  if (/pras|pliv|cosit|\bcosi/.test(t)) return 'prasit'
  if (/udat|\budare|irig/.test(t)) return 'irigatie'
  if (/mulc/.test(t)) return 'mulcire'
  if (/copil/.test(t)) return 'copilit'
  if (/legat|\blegare/.test(t)) return 'legat'
  return 'altele'
}

/** Doza spusă → cum o ține formularul de tratament. `null` = nu se poate socoti (se completează acolo). */
export function dozaDinText(doza: number | null, unitate: string | null): { metoda: 'stropire' | 'fertirigare'; mod: 'hl' | 'ha'; unitate: 'ml' | 'g'; doza: number } | null {
  const d = pozitiv(doza)
  if (d === null || !unitate) return null
  const u = curat(unitate).replace(/\s+/g, '').replace(/hectar(ul)?/, 'ha').replace(/litri|litru/g, 'l')
  const parti = u.match(/^(kg|g|l|ml)(?:\/|la|per)(ha|100l|hl|planta|pl)$/)
  if (!parti) return null
  const [, cantitate, baza] = parti
  const familie: 'ml' | 'g' = cantitate === 'kg' || cantitate === 'g' ? 'g' : 'ml'
  const mare = cantitate === 'kg' || cantitate === 'l'
  if (baza === 'ha') return { metoda: 'stropire', mod: 'ha', unitate: familie, doza: mare ? d : d / 1000 }
  if (baza === 'hl' || baza === '100l') return { metoda: 'stropire', mod: 'hl', unitate: familie, doza: mare ? d * 1000 : d }
  return familie === 'g' && !mare ? { metoda: 'fertirigare', mod: 'hl', unitate: 'g', doza: d } : null
}

function goala(rand: RandPropunere, ctx: ContextPropuneri): Evaluare {
  return {
    fel: rand.citit.fel,
    drept: rand.citit.fel === 'necunoscut' ? false : ctx.drepturi[rand.citit.fel],
    data: null,
    parcelaIds: [],
    ambigue: [],
    persoana: { id: null, nume: rand.citit.persoana?.trim() ?? '', candidati: [] },
    kg: null,
    pret: null,
    total: null,
    suma: null,
    categorie: null,
    plata: null,
    confirmare: null,
    optiuniPret: [],
    ciorna: null,
    lucrare: null,
    lipsa: [],
    gata: false,
  }
}

/** Parcelele spuse, cu alegerile omului peste cele ambigue. */
function parcelele(rand: RandPropunere, ctx: ContextPropuneri) {
  const gasite = potrivesteParcele(rand.citit.parcele, ctx.parcele)
  const ids = [...gasite.ids]
  const ambigue: ParcelaAmbigua[] = []
  for (const ambigua of gasite.ambigue) {
    const ales = rand.alegeri.parcele?.[curat(ambigua.spus)]
    if (ales && ambigua.candidati.some((parcela) => parcela.id === ales)) {
      if (!ids.includes(ales)) ids.push(ales)
    } else ambigue.push(ambigua)
  }
  // Nimic spus și o singură parcelă (ori una singură de vânzare): aceea.
  if (rand.citit.parcele.length === 0) {
    const comerciale = ctx.parcele.filter((parcela) => parcela.rol === 'comercial')
    const una = ctx.parcele.length === 1 ? ctx.parcele[0] : comerciale.length === 1 ? comerciale[0] : null
    if (una) ids.push(una.id)
  }
  return { ids, ambigue, negasite: gasite.negasite }
}

function lipsaParcele(evaluare: Evaluare, negasite: string[]): Lipsa | null {
  if (evaluare.ambigue.length > 0) return { cod: 'parcela', text: `care parcelă e „${evaluare.ambigue[0].spus}”?` }
  if (negasite.length > 0) return { cod: 'parcela', text: `nu am găsit parcela „${negasite[0]}”` }
  if (evaluare.parcelaIds.length === 0) return { cod: 'parcela', text: 'alege parcela' }
  return null
}

function persoanaDin(rand: RandPropunere, persoane: readonly PersoanaDeGasit[]): Evaluare['persoana'] {
  const nume = rand.citit.persoana?.trim() ?? ''
  const gasita = potrivestePersoana(nume, persoane)
  const ales = rand.alegeri.persoana
  if (ales === 'fara') return { id: null, nume: '', candidati: [] }
  if (ales && persoane.some((persoana) => persoana.id === ales)) {
    return { id: ales, nume: persoane.find((persoana) => persoana.id === ales)!.nume, candidati: gasita.candidati }
  }
  return { id: gasita.id, nume: gasita.id ? gasita.candidati[0].nume : nume, candidati: gasita.candidati }
}

function kgDin(citit: Propunere): number | null {
  const unitate = curat(citit.unitate ?? '')
  if (unitate && !/^(kg|kile|kilograme|kil|kilogram)$/.test(unitate)) return null
  return pozitiv(citit.cantitate)
}

/** Prețul unei comenzi sau vânzări: spus limpede, ales de praguri ori propus de la client / cel standard. */
function puneBani(evaluare: Evaluare, rand: RandPropunere, ctx: ContextPropuneri, clientId: string | null) {
  const { citit, alegeri } = rand
  const kg = evaluare.kg
  if (kg === null) return
  const cine = clientId ?? curat(evaluare.persoana.nume)
  const semnatura = (pret: number) => `${pret}|${kg}|${cine}`
  const bucata = ctx.fraza.includes(citit.text.trim()) ? citit.text : ctx.fraza
  const suma = pozitiv(citit.suma)

  const cereConfirmare = (pret: number, explicatie: string) => {
    evaluare.pret = pret
    evaluare.total = round2(pret * kg)
    const s = semnatura(pret)
    evaluare.confirmare = {
      buton: 'Prețul e corect',
      text: `${formatLeiKg(pret)} · total ${formatLei(evaluare.total)}${explicatie ? ` · ${explicatie}` : ''}`,
      semnatura: s,
      confirmata: alegeri.confirmat === s,
    }
    if (!evaluare.confirmare.confirmata) evaluare.lipsa.push({ cod: 'confirma', text: 'confirmă prețul' })
  }

  const spus = (pret: number) => {
    // Spus limpede, dar ciudat față de prețurile fermei: se confirmă ca în formular („Da, e corect”).
    if (verificaPret(pret, ctx.praguri) !== 'ok') return cereConfirmare(pret, textSigur(pret, ctx.praguri)?.detaliu ?? '')
    evaluare.pret = pret
    evaluare.total = round2(pret * kg)
  }

  if (suma !== null) {
    const limpede = contineNumarul(bucata, suma)
    if (citit.suma_fel === 'pe_unitate' && limpede && spunePeKg(bucata)) return spus(suma)
    if (citit.suma_fel === 'total' && limpede && spuneTotal(bucata)) {
      const pret = round2(suma / kg)
      // Împărțirea care nu iese exact schimbă totalul: se confirmă.
      return round2(pret * kg) === suma ? spus(pret) : cereConfirmare(pret, `ai spus ${formatLei(suma)} în total`)
    }
    const optiuni: OptiunePret[] = (
      [
        { fel: 'pe_kg' as const, pret: round2(suma) },
        { fel: 'total' as const, pret: round2(suma / kg) },
      ] satisfies Array<{ fel: 'pe_kg' | 'total'; pret: number }>
    ).map((optiune) => ({ ...optiune, total: round2(optiune.pret * kg), semnatura: semnatura(optiune.pret) }))
    const ales = optiuni.find((optiune) => optiune.fel === alegeri.pretFel)
    if (ales) return cereConfirmare(ales.pret, '')
    const plauzibile = optiuni.filter((optiune) => verificaPret(optiune.pret, ctx.praguri) === 'ok')
    if (plauzibile.length === 1) {
      evaluare.optiuniPret = optiuni
      return cereConfirmare(plauzibile[0].pret, '')
    }
    evaluare.optiuniPret = optiuni
    evaluare.lipsa.push({ cod: 'pret_fel', text: `${formatLei(suma)} e pe kilogram sau în total?` })
    return
  }

  const client = ctx.clienti.find((item) => item.id === clientId) ?? null
  const propus = ctx.pretStandard ? pretPentruClient(client, ctx.pretStandard) : null
  if (!propus || !(propus.pret > 0)) {
    evaluare.lipsa.push({ cod: 'pret', text: 'scrie prețul' })
    return
  }
  cereConfirmare(propus.pret, propus.sursa === 'negociat' ? `prețul lui ${client!.nume_client}` : 'prețul standard')
}

function evalueazaRecoltare(evaluare: Evaluare, rand: RandPropunere, ctx: ContextPropuneri) {
  const { citit } = rand
  const data = citit.data ? ziValida(citit.data) : ctx.azi
  evaluare.data = data && data <= ctx.azi ? data : null
  if (!evaluare.data) evaluare.lipsa.push({ cod: 'data', text: 'alege ziua' })

  const culegatori = ctx.culegatori.filter((item) => item.status_activ !== false).map((item) => ({ id: item.id, nume: item.nume_prenume?.trim() || '' }))
  evaluare.persoana = persoanaDin(rand, culegatori)
  const culegator = ctx.culegatori.find((item) => item.id === evaluare.persoana.id) ?? null
  if (!culegator) {
    evaluare.lipsa.push({
      cod: 'culegator',
      text: evaluare.persoana.candidati.length > 1 ? `care „${citit.persoana}”?` : citit.persoana ? `„${citit.persoana}” e culegător nou` : 'alege culegătorul',
    })
  } else if (!(Number(culegator.tarif_lei_kg) > 0)) {
    evaluare.lipsa.push({ cod: 'tarif', text: `ce tarif are ${evaluare.persoana.nume}?` })
  }

  evaluare.kg = kgDin(citit)
  if (evaluare.kg === null) evaluare.lipsa.push({ cod: 'kg', text: 'scrie kilogramele' })

  const { ids, ambigue, negasite } = parcelele(rand, ctx)
  evaluare.parcelaIds = ids
  evaluare.ambigue = ambigue
  const parcela = lipsaParcele(evaluare, negasite) ?? (ids.length > 1 ? { cod: 'parcela' as const, text: 'o recoltare e de pe o singură parcelă' } : null)
  if (parcela) evaluare.lipsa.push(parcela)
  else {
    const aleasa = ctx.parcele.find((item) => item.id === ids[0])
    if (getParcelaCropRows(aleasa).length > 1) evaluare.lipsa.push({ cod: 'cultura', text: 'alege cultura de pe parcelă' })
    if (evaluare.data && ctx.parceleInPauza(evaluare.data).has(ids[0])) evaluare.lipsa.push({ cod: 'pauza', text: 'parcela e în pauză după tratament' })
  }
}

function evalueazaVanzare(evaluare: Evaluare, rand: RandPropunere, ctx: ContextPropuneri) {
  const { citit, alegeri } = rand
  const clienti = ctx.clienti.map((client) => ({ id: client.id, nume: client.nume_client }))
  evaluare.persoana = persoanaDin(rand, clienti)
  const spusClient = Boolean(citit.persoana?.trim()) && alegeri.persoana !== 'fara'

  if (evaluare.fel === 'vanzare') {
    evaluare.plata = alegeri.plata ?? citit.plata
    const zi = alegeri.azi ? ctx.azi : citit.data ? ziValida(citit.data) : ctx.azi
    evaluare.data = zi === ctx.azi ? zi : null
    if (!evaluare.data) evaluare.lipsa.push({ cod: 'azi', text: 'vânzarea se notează doar în ziua ei' })
    if (!evaluare.plata) evaluare.lipsa.push({ cod: 'plata', text: 'a plătit?' })
    // Neplătit: nu e vânzare rapidă (aceea e mereu încasată), ci comandă de azi.
    if (evaluare.plata === 'neplatit') evaluare.fel = 'comanda'
  } else {
    evaluare.plata = alegeri.plata ?? citit.plata
    const zi = ziValida(citit.data)
    evaluare.data = zi && zi >= ctx.azi ? zi : null
    if (!evaluare.data) evaluare.lipsa.push({ cod: 'data', text: 'când o livrezi?' })
  }

  if (evaluare.persoana.candidati.length > 1 && !evaluare.persoana.id) evaluare.lipsa.push({ cod: 'client', text: `care „${citit.persoana}”?` })
  else if (evaluare.fel === 'comanda' && !evaluare.persoana.id && !evaluare.persoana.nume) evaluare.lipsa.push({ cod: 'client', text: 'pentru cine?' })
  // Vânzarea rapidă leagă doar un client din fișă: un nume necunoscut nu se pierde pe tăcute.
  else if (evaluare.fel === 'vanzare' && spusClient && !evaluare.persoana.id) evaluare.lipsa.push({ cod: 'client', text: `„${citit.persoana}” e client nou` })

  evaluare.kg = kgDin(citit)
  if (evaluare.kg === null) evaluare.lipsa.push({ cod: 'kg', text: 'scrie kilogramele' })
  if (ctx.culturi > 1) evaluare.lipsa.push({ cod: 'cultura', text: 'alege cultura' })
  puneBani(evaluare, rand, ctx, evaluare.persoana.id)
}

function evalueazaTratament(evaluare: Evaluare, rand: RandPropunere, ctx: ContextPropuneri) {
  const { citit } = rand
  const zi = citit.data ? ziValida(citit.data) : ctx.azi
  evaluare.data = zi
  if (!zi) evaluare.lipsa.push({ cod: 'data', text: 'alege ziua' })

  const { ids, ambigue, negasite } = parcelele(rand, ctx)
  evaluare.parcelaIds = ids
  evaluare.ambigue = ambigue
  const parcela = lipsaParcele(evaluare, negasite)
  if (parcela) evaluare.lipsa.push(parcela)

  const deGasit = ctx.catalog.map((produs) => ({ id: produs.id, nume: produs.nume_comercial, tip: produs.tip, inMagazie: produs.tenant_id !== null }))
  const produse: ProdusCiorna[] = []
  let metoda: CiornaTratament['metoda'] | null = null
  let mod: CiornaTratament['mod'] | null = null
  let dozaNeclara = false
  for (const spus of citit.produse) {
    const potrivire = potrivesteProdus(spus.nume, deGasit)
    const produs = potrivire.fel === 'ales' ? ctx.catalog.find((item) => item.id === potrivire.ales.id) : undefined
    if (!produs) {
      evaluare.lipsa.push({ cod: 'produs', text: `alege produsul „${spus.nume}”` })
      continue
    }
    const doza = dozaDinText(spus.doza, spus.doza_unitate)
    if (!doza || (mod !== null && (mod !== doza.mod || metoda !== doza.metoda))) {
      dozaNeclara = true
      produse.push(produsDinCatalog(produs, 'ml'))
      continue
    }
    mod = doza.mod
    metoda = doza.metoda
    const ciorna = produsDinCatalog(produs, doza.unitate)
    produse.push(doza.metoda === 'fertirigare' ? { ...ciorna, gPePlanta: doza.doza } : { ...ciorna, doza: doza.doza })
  }
  if (citit.produse.length === 0) evaluare.lipsa.push({ cod: 'produs', text: 'alege produsul' })

  const alese = ctx.parcele.filter((item) => ids.includes(item.id))
  const ciorna: CiornaTratament = { metoda: metoda ?? 'stropire', parcelaIds: ids, produse, mod: mod ?? 'hl', volumL: volumPropus(alese) }
  evaluare.ciorna = ciorna
  if (dozaNeclara) evaluare.lipsa.push({ cod: 'doza', text: 'scrie doza' })
  else if (!evaluare.lipsa.some((lipsa) => lipsa.cod === 'produs' || lipsa.cod === 'parcela')) {
    const lipseste = ceLipseste(ciorna, ctx.parcele)
    if (lipseste) evaluare.lipsa.push({ cod: 'doza', text: lipseste.replace(/\.$/, '').toLowerCase() })
    else if (zi && ctx.areAvertismente(ciorna, zi)) evaluare.lipsa.push({ cod: 'avertisment', text: 'are avertismente: verifică în formular' })
  }
}

function evalueazaCheltuiala(evaluare: Evaluare, rand: RandPropunere, ctx: ContextPropuneri) {
  const { citit, alegeri } = rand
  const zi = citit.data ? ziValida(citit.data) : ctx.azi
  evaluare.data = zi && zi <= ctx.azi ? zi : null
  if (!evaluare.data) evaluare.lipsa.push({ cod: 'data', text: 'alege ziua' })
  const bucata = ctx.fraza.includes(citit.text.trim()) ? citit.text : ctx.fraza
  evaluare.categorie = categorieDinText(bucata)

  const suma = pozitiv(citit.suma)
  if (suma === null) {
    evaluare.lipsa.push({ cod: 'suma', text: 'scrie suma' })
    return
  }
  const bucati = pozitiv(citit.cantitate)
  const peBucata = citit.suma_fel === 'pe_unitate' && bucati !== null
  evaluare.suma = round2(peBucata ? suma * bucati : suma)
  const limpede = !peBucata && contineNumarul(bucata, suma) && (bucati === null || bucati === 1 || (citit.suma_fel === 'total' && spuneTotal(bucata)))
  if (limpede) return
  const semnatura = `${evaluare.suma}`
  evaluare.confirmare = {
    buton: 'Suma e corectă',
    text: peBucata ? `${bucati} × ${formatLei(suma)} = ${formatLei(evaluare.suma)} în total` : `${formatLei(evaluare.suma)} în total`,
    semnatura,
    confirmata: alegeri.confirmat === semnatura,
  }
  if (!evaluare.confirmare.confirmata) evaluare.lipsa.push({ cod: 'confirma', text: 'confirmă suma' })
}

function evalueazaLucrare(evaluare: Evaluare, rand: RandPropunere, ctx: ContextPropuneri) {
  const { citit } = rand
  const zi = citit.data ? ziValida(citit.data) : ctx.azi
  evaluare.data = zi
  if (!zi) evaluare.lipsa.push({ cod: 'data', text: 'alege ziua' })
  const { ids, ambigue, negasite } = parcelele(rand, ctx)
  evaluare.parcelaIds = ids
  evaluare.ambigue = ambigue
  const parcela = lipsaParcele(evaluare, negasite)
  if (parcela) evaluare.lipsa.push(parcela)
  const spus = citit.lucrare?.trim() || citit.text.trim()
  const tip = tipLucrare(spus)
  evaluare.lucrare = {
    tip,
    ceAiFacut: tip === 'altele' ? spus.slice(0, 80) : '',
    parcelaIds: ids,
    cine: citit.persoana?.trim() ?? '',
    nota: citit.nota?.trim() ?? '',
  }
}

export function evalueaza(rand: RandPropunere, ctx: ContextPropuneri): Evaluare {
  const evaluare = goala(rand, ctx)
  switch (rand.citit.fel) {
    case 'recoltare':
      evalueazaRecoltare(evaluare, rand, ctx)
      break
    case 'vanzare':
    case 'comanda':
      evalueazaVanzare(evaluare, rand, ctx)
      break
    case 'tratament':
      evalueazaTratament(evaluare, rand, ctx)
      break
    case 'cheltuiala':
      evalueazaCheltuiala(evaluare, rand, ctx)
      break
    case 'lucrare':
      evalueazaLucrare(evaluare, rand, ctx)
      break
    default:
      return evaluare
  }
  // Dreptul se judecă pe ce se va salva (o vânzare neplătită devine comandă).
  evaluare.drept = evaluare.fel !== 'necunoscut' && ctx.drepturi[evaluare.fel]
  evaluare.gata = evaluare.drept && evaluare.lipsa.length === 0
  return evaluare
}

/** Rândurile pe care le ia „Salvează toate”, în ordinea salvării. */
export function deSalvatToate(randuri: readonly RandPropunere[], ctx: ContextPropuneri): Array<{ rand: RandPropunere; evaluare: Evaluare }> {
  return randuri
    .filter((rand) => !rand.scos && !rand.salvat)
    .map((rand) => ({ rand, evaluare: evalueaza(rand, ctx) }))
    .filter((item) => item.evaluare.gata)
    .sort((a, b) => ORDINE_SALVARE.indexOf(a.evaluare.fel as FelScris) - ORDINE_SALVARE.indexOf(b.evaluare.fel as FelScris) || a.rand.poz - b.rand.poz)
}

/** „Alex Popa · 40 kg · Maravilla 1”, pentru rândul din listă. */
export function rezumatRand(evaluare: Evaluare, rand: RandPropunere, ctx: ContextPropuneri): string {
  const parcele = ctx.parcele.filter((parcela) => evaluare.parcelaIds.includes(parcela.id)).map((parcela) => parcela.nume_parcela?.trim() || 'Parcelă')
  const parti = [
    evaluare.persoana.nume || null,
    evaluare.kg !== null ? formatKg(evaluare.kg) : null,
    evaluare.ciorna?.produse.map((produs) => produs.nume).join(' + ') || null,
    evaluare.lucrare ? evaluare.lucrare.ceAiFacut || ETICHETA_LUCRARE[evaluare.lucrare.tip!] : null,
    evaluare.categorie,
    evaluare.suma !== null ? formatLei(evaluare.suma) : null,
    evaluare.pret !== null ? formatLeiKg(evaluare.pret) : null,
    parcele.length > 3 ? `${parcele.length} parcele` : parcele.join(', ') || null,
  ].filter(Boolean)
  return parti.join(' · ') || rand.citit.text
}
