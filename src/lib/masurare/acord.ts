/**
 * Acordul omului pentru măsurare și pentru reclama de la Meta (promptul 50). Singurul lucru scris în browser fără acord
 * e chiar alegerea lui (`caiet_acord`).
 */
import { citesteCheie, scrieCheie, stergeCheie } from '@/lib/storage/chei'

/**
 * Cât e pornit, măsurarea vizitelor cere „Accept”: fără el nu se scrie nimic în browser, nu există id de vizitator și
 * nu pleacă nimic la `/api/masurare`. Se pune pe `false` doar după răspunsul unui jurist: atunci se numără din prima,
 * iar „Nu mă număra” din Confidențialitate oprește.
 */
export const MASURARE_CERE_ACORD: boolean = true

export type Alegere = 'da' | 'nu'
export type TipAcord = 'masurare' | 'marketing'
export type Acord = Partial<Record<TipAcord, Alegere>>

export const CHEIE_ACORD = 'caiet_acord'
/** Sursa primei vizite (doar cu acord). Se șterge la „Refuz”. */
export const CHEIE_SURSA = 'caiet_sursa'
export const EVENIMENT_ACORD = 'caiet:acord'

export function parseazaAcord(text: string | null): Acord {
  if (!text) return {}
  try {
    const brut = JSON.parse(text) as Record<string, unknown>
    const acord: Acord = {}
    for (const tip of ['masurare', 'marketing'] as const) {
      if (brut?.[tip] === 'da' || brut?.[tip] === 'nu') acord[tip] = brut[tip]
    }
    return acord
  } catch {
    return {}
  }
}

/** Alegerea de acum, și când stocarea refuză scrierea (atunci ține doar cât e pagina deschisă). */
let inMemorie: Acord = {}

export function citesteAcord(): Acord {
  return { ...parseazaAcord(citesteCheie(CHEIE_ACORD)), ...inMemorie }
}

export function scrieAcord(tip: TipAcord, alegere: Alegere): void {
  const acord = { ...citesteAcord(), [tip]: alegere }
  inMemorie = scrieCheie(CHEIE_ACORD, JSON.stringify(acord)) ? {} : acord
  if (tip === 'masurare' && alegere === 'nu') stergeCheie(CHEIE_SURSA)
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENIMENT_ACORD))
}

export function masurareaPermisa(acord: Acord = citesteAcord(), cereAcord: boolean = MASURARE_CERE_ACORD): boolean {
  return cereAcord ? acord.masurare === 'da' : acord.masurare !== 'nu'
}

export function abonareAcord(la: () => void): () => void {
  window.addEventListener(EVENIMENT_ACORD, la)
  window.addEventListener('storage', la)
  return () => {
    window.removeEventListener(EVENIMENT_ACORD, la)
    window.removeEventListener('storage', la)
  }
}

export function __uitaAcordulPentruTeste() {
  inMemorie = {}
}
