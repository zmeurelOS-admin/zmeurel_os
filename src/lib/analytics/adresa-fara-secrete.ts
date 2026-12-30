/**
 * Adresa care pleacă la Vercel Analytics și Speed Insights (promptul 50): fără tokenul din linkurile de invitație,
 * de livrator și de raport public, și doar cu `utm_*` în query (restul pot fi coduri de autentificare).
 */
import { CHEI_UTM } from '@/lib/masurare/sursa'

const CU_TOKEN = /^\/(invite|livrator|a)\/[^/]+/

export function adresaFaraSecrete(url: string): string {
  let adresa: URL
  try {
    adresa = new URL(url)
  } catch {
    return url.split(/[?#]/)[0]
  }
  adresa.pathname = adresa.pathname.replace(CU_TOKEN, '/$1/[token]')
  const curata = new URLSearchParams()
  for (const cheie of CHEI_UTM) {
    const valoare = adresa.searchParams.get(cheie)
    if (valoare) curata.set(cheie, valoare)
  }
  adresa.search = curata.toString()
  adresa.hash = ''
  return adresa.toString()
}
