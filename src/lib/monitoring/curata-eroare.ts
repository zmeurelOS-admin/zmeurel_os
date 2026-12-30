/**
 * Curățarea erorilor din browser înainte să plece și încă o dată pe server (promptul 50). Pur, testat.
 * Pornește de la `sanitizeForLog` (emailuri, telefoane, tokenuri) și scoate tot ce poate purta date ale fermei.
 */
import { sanitizeForLog } from '@/lib/logging/redaction'

export const LUNGIME_MESAJ = 300
export const LUNGIME_STACK = 2000
export const LUNGIME_PAGINA = 200

const PARAMETRI_ADRESA = /((?:https?:\/\/|\/)[^\s?#()'"]*)[?#][^\s)'"]*/g
const VALORI_DIN_CHEIE = /(Key \([^)]*\)=)\((?:[^()]|\([^()]*\))*\)/g
/** Numele de proprietăți din erorile motorului JS („reading 'map'”) rămân: sunt cod, nu date. */
const PROPRIETATE = /((?:reading|property|setting)\s+)'([A-Za-z_$][\w$]{0,39})'/g
const INTRE_GHILIMELE = /"[^"\n]*"|„[^”"\n]*[”"]|«[^»\n]*»|`[^`\n]*`|(?<![A-Za-z0-9_])'[^'\n]*'(?![A-Za-z0-9_])/g
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const CU_TOKEN = /\/(invite|livrator|a)\/(?!\[)[^/\s?#:)]+/g
/** Cifre multe la rând: telefoane scrise legat, CNP-uri, numere de cont. Liniile din stack au mai puține. */
const CIFRE_MULTE = /\d{9,}/g

function faraIdentificatori(text: string): string {
  return text.replace(CU_TOKEN, '/$1/[token]').replace(UUID, '[id]')
}

function curata(text: string, lungime: number): string {
  const protejat: string[] = []
  let out = faraIdentificatori(text.slice(0, lungime * 2).replace(PARAMETRI_ADRESA, '$1'))
    .replace(VALORI_DIN_CHEIE, '$1(…)')
    .replace(PROPRIETATE, (_tot, inainte: string, nume: string) => `${inainte}§${protejat.push(nume) - 1}§`)
    .replace(INTRE_GHILIMELE, '"…"')
    .replace(/§(\d+)§/g, (_tot, index: string) => `'${protejat[Number(index)]}'`)
  out = String(sanitizeForLog(out, { maxStringLength: lungime * 2 })).replace(CIFRE_MULTE, '[număr]')
  return out.slice(0, lungime)
}

export const curataMesaj = (mesaj: string) => curata(mesaj.trim(), LUNGIME_MESAJ)
export const curataStack = (stack: string) => curata(stack, LUNGIME_STACK)

/** Calea, fără parametri, fără tokenuri și fără id-uri: `/parcele/[id]`, `/a/[token]`. */
export function curataPagina(cale: string): string {
  return faraIdentificatori(cale.split(/[?#]/)[0])
    .split('/')
    .map((parte) => (/^\d+$/.test(parte) || (parte.length >= 16 && /\d/.test(parte) && /[a-z]/i.test(parte)) ? '[id]' : parte))
    .join('/')
    .slice(0, LUNGIME_PAGINA)
}

/** Aceeași eroare = același mesaj și aceeași primă linie din stack (FNV-1a, nu e secret). */
export function amprenta(mesaj: string, stack: string): string {
  const linie = stack.split('\n').find((rand) => /^\s*at\s|@/.test(rand))?.trim() ?? ''
  let hash = 0x811c9dc5
  for (const char of `${mesaj}\n${linie}`) {
    hash ^= char.codePointAt(0) ?? 0
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

const ZGOMOT_MESAJ = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /AbortError|signal is aborted|The (user|operation) (was )?aborted|^aborted$/i,
  // Scripturile puse în pagină de browserul din Facebook / Instagram.
  /Java (object is gone|bridge method)|window\.webkit\.messageHandlers|_AutofillCallbackHandler/i,
]
const ZGOMOT_STACK = /(chrome|moz|safari(-web)?)-extension:\/\/|connect\.facebook\.net|fbevents\.js/i

export function esteZgomot(mesaj: string, stack: string): boolean {
  return !mesaj.trim() || ZGOMOT_MESAJ.some((model) => model.test(mesaj)) || ZGOMOT_STACK.test(stack)
}

/** „Android · Chrome 131 · Facebook” (cel mult 80 de caractere); destul ca să reproduci, fără amprentarea omului. */
export function numeBrowser(userAgent: string): string {
  const sistem = /Android/.test(userAgent)
    ? 'Android'
    : /iPhone|iPad|iPod/.test(userAgent)
      ? 'iOS'
      : /Windows/.test(userAgent)
        ? 'Windows'
        : /Mac OS X/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'alt sistem'
  const motor = /(EdgA?|SamsungBrowser|OPR|FxiOS|Firefox|CriOS|Chrome)\/(\d+)/.exec(userAgent)
  const safari = !motor && /Version\/(\d+).*Safari/.exec(userAgent)
  const nume = motor ? `${motor[1]} ${motor[2]}` : safari ? `Safari ${safari[1]}` : 'alt browser'
  const aplicatie = /FBAN|FBAV|FB_IAB/.test(userAgent) ? ' · Facebook' : /Instagram/.test(userAgent) ? ' · Instagram' : ''
  return `${sistem} · ${nume}${aplicatie}`.slice(0, 80)
}
