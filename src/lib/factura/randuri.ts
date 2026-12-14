/**
 * Rândurile din ecranul „Verifică” al unei facturi (promptul 45, §1.5–1.6): ce s-a potrivit, ce lipsește, ce
 * cheltuieli ies și cu ce chei se salvează. Funcții pure; nimic nu se scrie de aici.
 */
import { CATEGORII_CHELTUIELI, type CategorieCheltuiala } from '@/lib/financial/categories'
import { categorieCheltuiala, cheieDerivata } from '@/lib/magazie/bani'
import { formatCantitateStoc, type UnitateStoc } from '@/lib/magazie/unitati'
import { idDerivat } from '@/lib/plan/formular'

import { preturiRanduri } from './bani'
import { cantitateInStoc, unitatePentruProdusNou, type CantitateInStoc } from './cantitati'
import { potrivesteProdus, type Potrivire, type ProdusDePotrivit } from './potrivire'
import type { FacturaCitita } from './schema'
import { faraDiacritice, faraMarime } from './text'

export type ProdusFacturaDePotrivit = ProdusDePotrivit & { unitate?: UnitateStoc }

export interface ProdusRand {
  /** `null` = produs nou, creat la salvare. */
  id: string | null
  nume: string
  tip: string
}

export interface RandVerificare {
  /** Poziția de la citire: din ea vine cheia de salvare, deci nu se renumerotează. */
  poz: number
  denumire: string
  scos: boolean
  doarCheltuiala: boolean
  cantitateCitita: number | null
  unitateCitita: string | null
  potrivire: Potrivire
  produs: ProdusRand | null
  unitate: UnitateStoc
  /** Produsul e deja în Magazie: unitatea lui nu se mai schimbă. */
  unitateFixa: boolean
  /** „Cât are o bucată?”, scris de om. */
  continut: number | null
  /** Cantitatea scrisă de om, în unitatea Magaziei; are întâietate. */
  cantitateScrisa: number | null
  pret: number | null
  categorie: CategorieCheltuiala
  neclar: boolean
  verificat: boolean
}

const DOAR_CHELTUIALA = /\b(transport|livrare|curier(at)?|taxa|timbru|discount|reducere|rabat|sgr|garantie|manipulare|comision|avans|motorina|benzina|adblue|caserole?|ladit[ae]|cutii)\b/

export function esteDoarCheltuiala(denumire: string, pret: number | null): boolean {
  return (pret !== null && pret < 0) || DOAR_CHELTUIALA.test(faraDiacritice(denumire.toLowerCase()))
}

function categorieFaraProdus(denumire: string): CategorieCheltuiala {
  const text = faraDiacritice(denumire.toLowerCase())
  if (/\b(motorina|benzina|adblue)\b/.test(text)) return 'Combustibil'
  if (/\b(caserole?|ladit[ae]|cutii)\b/.test(text)) return 'Ambalaje'
  return 'Altele'
}

/** Felul unui produs nou, după cuvintele de pe factură; omul îl poate schimba. */
export function tipProdusDinDenumire(denumire: string): string {
  const text = faraDiacritice(denumire.toLowerCase())
  if (/\bfung/.test(text)) return 'fungicid'
  if (/\binsect/.test(text)) return 'insecticid'
  if (/\bacar/.test(text)) return 'acaricid'
  if (/\berb/.test(text)) return 'erbicid'
  if (/\bfoliar/.test(text)) return 'foliar'
  if (/ingra?s|\bnpk\b|\d+\s*-\s*\d+\s*-\s*\d+|fertil|kristalon|azotat|uree|sulfat de (potasiu|amoniu|magneziu)/.test(text)) return 'ingrasamant'
  return 'altul'
}

export const categorieProdus = (tip: string): CategorieCheltuiala => (tip === 'altul' ? 'Altele' : categorieCheltuiala(tip))

/** Produsul ales pe un rând (din listă sau nou): unitatea și categoria vin de la el. */
export function cuProdus(rand: RandVerificare, produs: ProdusRand, stoc: UnitateStoc | undefined): RandVerificare {
  const unitate = stoc ?? unitatePentruProdusNou(rand.denumire, rand.unitateCitita)
  return {
    ...rand,
    doarCheltuiala: false,
    produs,
    unitate,
    unitateFixa: stoc !== undefined,
    categorie: categorieProdus(produs.tip),
    // O cantitate scrisă în altă unitate nu mai are sens.
    cantitateScrisa: unitate === rand.unitate ? rand.cantitateScrisa : null,
  }
}

export const produsNou = (denumire: string): ProdusRand => ({
  id: null,
  nume: faraMarime(denumire) || denumire.trim(),
  tip: tipProdusDinDenumire(denumire),
})

export function randuriDinFactura(factura: FacturaCitita, produse: readonly ProdusFacturaDePotrivit[]): RandVerificare[] {
  const preturi = preturiRanduri(factura)
  const stoc = new Map(produse.filter((produs) => produs.inMagazie).map((produs) => [produs.id, produs.unitate]))
  return factura.randuri.map((citit, poz) => {
    const pret = preturi[poz]
    const potrivire = potrivesteProdus(citit.denumire, produse)
    const doarCheltuiala = esteDoarCheltuiala(citit.denumire, pret)
    const baza: RandVerificare = {
      poz,
      denumire: citit.denumire,
      scos: false,
      doarCheltuiala,
      cantitateCitita: citit.cantitate,
      unitateCitita: citit.unitate,
      potrivire,
      produs: null,
      unitate: unitatePentruProdusNou(citit.denumire, citit.unitate),
      unitateFixa: false,
      continut: null,
      cantitateScrisa: null,
      pret,
      categorie: doarCheltuiala ? categorieFaraProdus(citit.denumire) : categorieProdus(tipProdusDinDenumire(citit.denumire)),
      neclar: citit.neclar,
      verificat: false,
    }
    if (doarCheltuiala || potrivire.fel !== 'ales') return baza
    const { id, nume, tip } = potrivire.ales
    return cuProdus(baza, { id, nume, tip }, stoc.get(id))
  })
}

export function cantitateRand(rand: RandVerificare): CantitateInStoc {
  if (rand.cantitateScrisa !== null && rand.cantitateScrisa > 0) return { cantitate: rand.cantitateScrisa }
  return cantitateInStoc({
    cantitate: rand.cantitateCitita,
    unitate: rand.unitateCitita,
    denumire: rand.denumire,
    unitateStoc: rand.unitate,
    continut: rand.continut,
  })
}

export type ProblemaRand = 'produs' | 'cantitate' | 'marime' | 'unitate' | 'pret' | 'neclar'

/**
 * Ce mai trebuie completat pe un rând. `cuBani` = se trece și la cheltuieli (deci prețul e obligatoriu);
 * operatorul nu are bani, deci rândurile „doar cheltuială” nu-l privesc.
 */
export function problemeRand(rand: RandVerificare, optiuni: { cuBani: boolean }): ProblemaRand[] {
  if (rand.scos) return []
  if (rand.doarCheltuiala) return optiuni.cuBani && rand.pret === null ? ['pret'] : []
  const probleme: ProblemaRand[] = []
  if (!rand.produs) probleme.push('produs')
  const cantitate = cantitateRand(rand)
  if ('lipsa' in cantitate) probleme.push(cantitate.lipsa)
  if (optiuni.cuBani && rand.pret === null) probleme.push('pret')
  if (rand.neclar && !rand.verificat) probleme.push('neclar')
  return probleme
}

export function textProblema(problema: ProblemaRand, unitate: UnitateStoc): string {
  switch (problema) {
    case 'produs':
      return 'alege produsul'
    case 'cantitate':
      return 'scrie cantitatea'
    case 'marime':
      return unitate === 'l' ? 'câți litri are o bucată?' : 'câte kg are o bucată?'
    case 'unitate':
      return `scrie cantitatea în ${unitate}`
    case 'pret':
      return 'scrie prețul'
    default:
      return 'greu de citit: verifică'
  }
}

/** Rândurile de completat stau primele; în rest, ordinea de pe factură. */
export function ordoneazaRanduri(randuri: readonly RandVerificare[], optiuni: { cuBani: boolean }): RandVerificare[] {
  return [...randuri].sort((a, b) => Number(problemeRand(a, optiuni).length === 0) - Number(problemeRand(b, optiuni).length === 0) || a.poz - b.poz)
}

// ─── Cheltuielile și cheile ──────────────────────────────────────────────────────────────────────────────────────

export interface CheltuialaFactura {
  categorie: CategorieCheltuiala
  suma: number
  descriere: string
  clientSyncId: string
  pozitii: number[]
}

const bani = (value: number) => Math.round(value * 100) / 100

/** Cheia intrării în Magazie a unui rând: aceeași la reîncercare, chiar dacă alte rânduri au fost scoase. */
export const cheieIntrare = (cheie: string, poz: number) => idDerivat(cheie, poz)

export const cheieCheltuiala = (cheie: string, categorie: CategorieCheltuiala) =>
  idDerivat(cheieDerivata(cheie), CATEGORII_CHELTUIELI.indexOf(categorie))

function textRand(rand: RandVerificare): string {
  const cantitate = cantitateRand(rand)
  if (rand.doarCheltuiala || !rand.produs || 'lipsa' in cantitate) return rand.denumire.trim()
  return `${rand.produs.nume} ${formatCantitateStoc(cantitate.cantitate, rand.unitate)}`
}

/** O cheltuială pe categorie. O categorie ajunsă pe minus (doar reducere) scade din cea mai mare. */
export function cheltuieliDinRanduri(randuri: readonly RandVerificare[], cheie: string, numar: string | null): CheltuialaFactura[] {
  const grupe = new Map<CategorieCheltuiala, { suma: number; texte: string[]; pozitii: number[] }>()
  for (const rand of randuri) {
    if (rand.scos || rand.pret === null || rand.pret === 0) continue
    const grup = grupe.get(rand.categorie) ?? { suma: 0, texte: [], pozitii: [] }
    grup.suma = bani(grup.suma + rand.pret)
    grup.pozitii.push(rand.poz)
    if (rand.pret > 0) grup.texte.push(textRand(rand))
    grupe.set(rand.categorie, grup)
  }

  for (const [categorie, grup] of grupe) {
    if (grup.suma > 0) continue
    grupe.delete(categorie)
    const celMaiMare = [...grupe.values()].sort((a, b) => b.suma - a.suma)[0]
    if (celMaiMare) celMaiMare.suma = bani(celMaiMare.suma + grup.suma)
  }

  const prefix = numar?.trim() ? `Factura ${numar.trim()}` : 'Din poză'
  return [...grupe]
    .filter(([, grup]) => grup.suma > 0)
    .map(([categorie, grup]) => ({
      categorie,
      suma: grup.suma,
      descriere: `${prefix}: ${grup.texte.join(', ')}`.slice(0, 200),
      clientSyncId: cheieCheltuiala(cheie, categorie),
      pozitii: grup.pozitii,
    }))
}

export const sumaRandurilor = (randuri: readonly RandVerificare[]) =>
  bani(randuri.reduce((suma, rand) => suma + (rand.scos ? 0 : (rand.pret ?? 0)), 0))

export const DOCUMENT_DIN_FEL = { factura: 'factura', bon: 'bon', chitanta: 'chitanta', alt_document: 'altul', necitibil: null } as const

/** Data de pe document, dacă e o zi reală și nu e din viitor. */
export function dataDocument(data: string | null, azi: string): string | null {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data) || data > azi) return null
  const zi = new Date(`${data}T12:00:00Z`)
  return Number.isNaN(zi.getTime()) || zi.toISOString().slice(0, 10) !== data ? null : data
}

// ─── „Completează din poză” (Cheltuieli) ─────────────────────────────────────────────────────────────────────────

export interface CheltuialaDinPoza {
  /** `null` = necitită sau în altă monedă: o scrie omul. */
  suma: number | null
  data: string | null
  furnizor: string | null
  categorie: CategorieCheltuiala
  documentTip: (typeof DOCUMENT_DIN_FEL)[keyof typeof DOCUMENT_DIN_FEL]
  numar: string | null
  /** Câte rânduri par produse de Magazie. */
  produseMagazie: number
  monedaStraina: string | null
}

export const monedaStraina = (moneda: string | null): string | null => (moneda && !/^\s*(ron|lei)\.?\s*$/i.test(moneda) ? moneda.trim() : null)

/** Ce se completează într-o singură cheltuială: totalul documentului și categoria cu cei mai mulți bani. */
export function cheltuialaDinPoza(factura: FacturaCitita, produse: readonly ProdusFacturaDePotrivit[], azi: string): CheltuialaDinPoza {
  const randuri = randuriDinFactura(factura, produse)
  const peCategorie = new Map<CategorieCheltuiala, number>()
  for (const rand of randuri) peCategorie.set(rand.categorie, bani((peCategorie.get(rand.categorie) ?? 0) + (rand.pret ?? 0)))
  const categorie = [...peCategorie].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Altele'
  const straina = monedaStraina(factura.moneda)
  const total = factura.total ?? sumaRandurilor(randuri)
  return {
    suma: straina || !(total > 0) ? null : bani(total),
    data: dataDocument(factura.data, azi),
    furnizor: factura.furnizor?.trim() || null,
    categorie,
    documentTip: DOCUMENT_DIN_FEL[factura.fel],
    numar: factura.numar?.trim() || null,
    produseMagazie: randuri.filter((rand) => !rand.doarCheltuiala && (rand.potrivire.fel === 'ales' || tipProdusDinDenumire(rand.denumire) !== 'altul')).length,
    monedaStraina: straina,
  }
}
