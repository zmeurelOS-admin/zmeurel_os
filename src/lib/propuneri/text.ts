/** Verificări locale pe textul frazei: nu se ia de bun ce zice modelul despre bani și nu se cheamă modelul degeaba. */
import { faraDiacritice } from '@/lib/factura/text'

export const curat = (text: string) => faraDiacritice(String(text ?? '').toLowerCase()).replace(/\s+/g, ' ').trim()

/** În frază scrie limpede că prețul e pe kilogram. */
export function spunePeKg(text: string): boolean {
  return /(lei|ron)\s*(\/\s*kg|pe\s+(un\s+)?(kil|kg)|per\s+kg|\s+kilogramul|\s+kilul)|(pe|per)\s+(kil\w*|kg)\s+(cate\s+)?\d|cu\s+\d+([.,]\d+)?\s+(de\s+)?lei\s+(kilu|kg)/.test(curat(text))
}

/** În frază scrie limpede că suma e totalul. */
export function spuneTotal(text: string): boolean {
  return /\bin total\b|\btotal\s+\d|\bpe tot\b|\bcu totul\b/.test(curat(text))
}

/** Numărul (lei) apare chiar în bucata de frază, nu e socotit de model. */
export function contineNumarul(text: string, numar: number): boolean {
  const numere = curat(text).match(/\d+(?:[.,]\d+)?/g) ?? []
  return numere.some((bucata) => Math.abs(Number(bucata.replace(',', '.')) - numar) < 0.001)
}

const VERBE = /\b(a cules|am cules|au cules|a adus|am stropit|am dat cu|am fertilizat|am cumparat|am luat|am vandut|a comandat|vrea|am taiat|am prasit|am udat|am legat|am mulcit|am platit|am dat)\b/g

/**
 * Pare să fie mai mult de un lucru de notat? Folosit de chat și de „Din mesaj”, fără apel la model: cel puțin două
 * verbe de notat, ori trei bucăți „nume + kilograme”.
 */
export function pareMaiMulte(text: string): boolean {
  const t = curat(text)
  // O întrebare nu e ceva de notat.
  if (/\?\s*$/.test(t) || /^(cat|cati|cate|ce|cum|cand|unde|care|de ce|arata|spune|poti|vreau sa (stiu|vad))\b/.test(t)) return false
  const verbe = t.match(VERBE)?.length ?? 0
  const kilograme = t.match(/\d+([.,]\d+)?\s*(de\s+)?(kg|kile|kilograme|kil)\b/g)?.length ?? 0
  const bucati = t.split(/,|;|\.\s|\bsi\b|\biar\b/).filter((bucata) => /\d/.test(bucata)).length
  return verbe >= 2 || (verbe >= 1 && kilograme >= 2) || (verbe >= 1 && bucati >= 3)
}
