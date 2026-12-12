/**
 * Tariful culegătorului (promptul 38-financiar, §2): obligatoriu și mai mare ca 0, fără „Nu se plătește”.
 * Munca proprie se socotește și ea cost, deci și Andrei are tarif.
 *
 * Funcții pure: le folosesc formularul culegătorului, „Culegător nou” din Recoltări, alegerea „Ce tarif are …?”
 * și întrebarea „Aplic tariful nou și la recoltările vechi cu tarif 0?”.
 */
import { formatKg, formatLei, round2 } from '@/lib/format-ro'
import { accessLevelForModule, type FarmMemberModuleAccess } from '@/lib/farm-members/access'

export const MESAJ_TARIF_LIPSA = 'Scrie tariful: e obligatoriu.'
export const MESAJ_TARIF_ZERO = 'Tariful trebuie să fie mai mare ca 0, de exemplu 2,5.'
export const MESAJ_TARIF_TEXT = 'Scrie tariful cu cifre, de exemplu 2,5.'

/** Tariful e bun dacă e un număr mai mare ca 0. */
export function tarifValid(tarif: number | null | undefined): tarif is number {
  return typeof tarif === 'number' && Number.isFinite(tarif) && tarif > 0
}

/** Mesajul de sub câmp, sau `undefined` (câmp gol încă neatins = fără mesaj). */
export function eroareTarif(text: string, tarif: number | null): string | undefined {
  if (!text.trim()) return undefined
  if (tarif === null) return MESAJ_TARIF_TEXT
  if (!tarifValid(tarif)) return MESAJ_TARIF_ZERO
  return undefined
}

/** Culegătorul are tarif (nu e 0 sau gol). */
export function areTarif(culegator: { tarif_lei_kg?: number | null } | null | undefined): boolean {
  return tarifValid(Number(culegator?.tarif_lei_kg ?? NaN))
}

export interface RecoltareTarif {
  culegator_id: string | null
  kg_cal1: number | null
  kg_cal2: number | null
  pret_lei_pe_kg_snapshot: number | null
}

export interface RecoltariFaraTarif {
  numar: number
  kg: number
}

/** Recoltările unui culegător salvate cu tarif 0 sau fără tarif. */
export function recoltariFaraTarif(recoltari: readonly RecoltareTarif[], culegatorId: string): RecoltariFaraTarif {
  let numar = 0
  let kg = 0
  for (const recoltare of recoltari) {
    if (recoltare.culegator_id !== culegatorId) continue
    if (tarifValid(Number(recoltare.pret_lei_pe_kg_snapshot ?? 0))) continue
    numar += 1
    kg += (Number(recoltare.kg_cal1) || 0) + (Number(recoltare.kg_cal2) || 0)
  }
  return { numar, kg: round2(kg) }
}

/** Întrebarea de după salvarea tarifului, sau `null` dacă nu sunt recoltări vechi cu tarif 0. */
export function intrebareTarifVechi(
  fara: RecoltariFaraTarif,
  tarif: number,
): { titlu: string; detaliu: string; lei: number } | null {
  if (fara.numar === 0 || !tarifValid(tarif)) return null
  const lei = round2(fara.kg * tarif)
  const recoltari = fara.numar === 1 ? 'recoltarea veche' : `cele ${fara.numar} recoltări vechi`
  return {
    titlu: `Aplic tariful nou și la ${recoltari} cu tarif 0?`,
    detaliu: `${formatKg(fara.kg)} · +${formatLei(lei)} la manoperă`,
    lei,
  }
}

/**
 * „Aplic tariful și la recoltările vechi?” (promptul 40): doar proprietarul, ca `aplica_tarif_recoltari_fara_tarif`
 * în bază. Schimbă cheltuielile unor zile trecute.
 */
export function poateAplicaTarifVechi(memberRole: 'operator' | null | undefined): boolean {
  return memberRole !== 'operator'
}

/** „Ce tarif are X?” scrie în Culegători: proprietarul sau operatorul cu „Scrie” acolo (regula din baza de date). */
export function poatePuneTarif(
  memberRole: 'operator' | null | undefined,
  memberAccess: FarmMemberModuleAccess[] | undefined,
): boolean {
  return memberRole !== 'operator' || accessLevelForModule(memberAccess ?? [], 'culegatori') === 'write'
}
