/**
 * Curățarea denumirilor de pe facturi (promptul 45, §1.3): diacritice, punctuație, prescurtări, mărimi de ambalaj.
 * Funcții pure, folosite la potrivirea produselor, la unități și la potrivirile din frază.
 */

export function faraDiacritice(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

const UNITATI_MARIME = 'ml|litri|litru|ltr|lt|l|kilograme|kg|grame|gr|g'
const NUMAR = '\\d+(?:[.,]\\d+)?'

/** „5 x 1 L” (bax) sau „1L”, „250 ml”, „25 kg”. O concentrație („360 g/l”) nu e mărime. */
const REGEX_BAX = new RegExp(`(?<![\\w.,])(\\d+)\\s*[x×*]\\s*(${NUMAR})\\s*(${UNITATI_MARIME})(?![a-z0-9]|\\s*/)`, 'gi')
const REGEX_MARIME = new RegExp(`(?<![\\w.,/])(${NUMAR})\\s*(${UNITATI_MARIME})(?![a-z0-9]|\\s*/)`, 'gi')

export interface Marime {
  /** Conținutul unui ambalaj, în kg sau litri. */
  continut: number
  unitate: 'kg' | 'l'
}

function inBaza(valoare: number, unitate: string): Marime {
  const u = unitate.toLowerCase()
  if (u === 'ml') return { continut: valoare / 1000, unitate: 'l' }
  if (u === 'g' || u === 'gr' || u === 'grame') return { continut: valoare / 1000, unitate: 'kg' }
  if (u.startsWith('k')) return { continut: valoare, unitate: 'kg' }
  return { continut: valoare, unitate: 'l' }
}

const zecimal = (text: string) => Number(text.replace(',', '.'))

/** Mărimea ambalajului scrisă în denumire („5 x 1 L” → 5 l). `null` = nu scrie sau scrie de două feluri. */
export function marimeDinDenumire(denumire: string): Marime | null {
  const gasite: Marime[] = []
  const rest = denumire.replace(REGEX_BAX, (_tot, bucati: string, valoare: string, unitate: string) => {
    const marime = inBaza(zecimal(valoare), unitate)
    gasite.push({ continut: Number(bucati) * marime.continut, unitate: marime.unitate })
    return ' '
  })
  for (const [, valoare, unitate] of rest.matchAll(REGEX_MARIME)) gasite.push(inBaza(zecimal(valoare), unitate))
  const [prima] = gasite
  if (!prima) return null
  return gasite.every((marime) => marime.unitate === prima.unitate && marime.continut === prima.continut) ? prima : null
}

/** Denumirea fără mărimea ambalajului, cu literele ei (numele propus pentru un produs nou). */
export function faraMarime(denumire: string): string {
  return denumire
    .replace(REGEX_BAX, ' ')
    .replace(REGEX_MARIME, ' ')
    .replace(/\b(sac|bidon|flacon|fl\.|bax|punga|pungă|pachet|plic|cutie)\b/gi, ' ')
    .replace(/\s*[,;]\s*(?=[,;]|$)/g, ' ')
    .replace(/[-–,;(\s]+$/g, '')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const PRESCURTARI: Record<string, string> = {
  ingr: 'ingrasamant',
  ingras: 'ingrasamant',
  sol: 'solubil',
  fl: 'flacon',
  fung: 'fungicid',
  insect: 'insecticid',
  erb: 'erbicid',
  acar: 'acaricid',
}

/** Cuvinte care nu deosebesc un produs de altul. */
const FARA_ROST = new Set([
  'fungicid', 'insecticid', 'acaricid', 'erbicid', 'ingrasamant', 'foliar', 'solubil', 'promo', 'oferta', 'flacon', 'sac',
  'bidon', 'punga', 'plic', 'cutie', 'buc', 'bax', 'pachet', 'ambalaj', 'produs', 'de', 'cu', 'pentru', 'protectia',
  'plantelor', 'si', 'la', 'x',
])

/** Codurile de formulare: nu contează la potrivire („Switch 62.5 WG” = „Switch 62.5”). */
const FORMULARI = 'wg|wdg|sc|ec|wp|sl|od|se|ew|cs|sg|df'
const ESTE_FORMULARE = new RegExp(`^(${FORMULARI})$`)

export interface Cuvant {
  text: string
  /** Scris cu punct („Krist.”): poate fi începutul unui cuvânt mai lung. */
  prescurtat: boolean
}

export interface DenumireCurata {
  cuvinte: Cuvant[]
  /** Numerele și formulele din nume („62.5”, „20-20-20”). */
  numere: string[]
}

export function curataDenumirea(denumire: string): DenumireCurata {
  const text = faraDiacritice(denumire.toLowerCase())
    .replace(REGEX_BAX, ' ')
    .replace(REGEX_MARIME, ' ')
    .replace(new RegExp(`(\\d)(${FORMULARI})\\b`, 'g'), '$1 $2')
    .replace(/([a-z]{3,})(\d)/g, '$1 $2')

  const numere: string[] = []
  const cuvinte: Cuvant[] = []
  for (const bucata of text.match(/\d+(?:[.,]\d+)?(?:-\d+(?:[.,]\d+)?)*|[a-z][a-z0-9]*\.?/g) ?? []) {
    if (/^\d/.test(bucata)) {
      numere.push(bucata.replace(/,/g, '.'))
      continue
    }
    const prescurtat = bucata.endsWith('.')
    const simplu = bucata.replace(/\.$/, '')
    const intreg = prescurtat ? (PRESCURTARI[simplu] ?? simplu) : simplu
    cuvinte.push({ text: intreg, prescurtat: prescurtat && intreg === simplu })
  }

  const cuRost = cuvinte.filter((cuvant) => !FARA_ROST.has(cuvant.text) && !ESTE_FORMULARE.test(cuvant.text))
  // Un nume format doar din cuvinte „fără rost” („Îngrășământ foliar”) se compară cu ele.
  return { cuvinte: cuRost.length > 0 ? cuRost : cuvinte, numere }
}
