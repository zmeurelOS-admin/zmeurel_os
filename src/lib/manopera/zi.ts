/**
 * Manopera de cules pe zi (promptul 38-financiar, §2), aceeași regulă ca funcția SQL `manopera_sincronizeaza_zi`
 * (migrarea 20261202110000):
 *
 * - suma `valoare_munca_lei` a zilei > 0 → exact un rând „Manoperă cules” cu acea sumă;
 * - suma 0 sau nicio recoltare → niciun rând automat în ziua aceea;
 * - rândul păstrat: cel cu cheia zilei, altfel cel mai vechi rând vechi cu marcajul `[AUTO_MANOPERA]`; restul pleacă.
 *
 * Funcții pure: testul de paritate cu SQL-ul și calitatea datelor din raportul anual (§4).
 */
import { round2 } from '@/lib/format-ro'

export const CATEGORIE_MANOPERA_AUTOMATA = 'Manoperă cules'
export const MARCAJ_MANOPERA = '[AUTO_MANOPERA]'

export const cheieManoperaZi = (zi: string) => `manopera:${String(zi).slice(0, 10)}`

export interface RecoltareManopera {
  data: string
  valoare_munca_lei: number | null
}

export interface CheltuialaManopera {
  id: string
  data: string
  categorie: string | null
  descriere: string | null
  suma_lei: number | null
  auto_cheie?: string | null
  created_at?: string | null
}

/** Rândul e cheltuiala automată de manoperă (cu cheie sau cu marcajul vechi). */
export function esteRandManopera(rand: Pick<CheltuialaManopera, 'categorie' | 'descriere' | 'auto_cheie'>): boolean {
  if (rand.auto_cheie && rand.auto_cheie.startsWith('manopera:')) return true
  return rand.categorie === CATEGORIE_MANOPERA_AUTOMATA && String(rand.descriere ?? '').startsWith(MARCAJ_MANOPERA)
}

export interface PlanZi {
  suma: number
  /** Rândul care rămâne (actualizat la suma zilei), `null` = se creează unul (sau niciunul, la suma 0). */
  pastrat: string | null
  /** Rândurile automate care pleacă. */
  sterse: string[]
  /** Se creează un rând nou. */
  creeaza: boolean
}

/** Ce face sincronizarea pentru o zi: aceeași ordine de alegere ca SQL-ul. */
export function planManoperaZi(
  zi: string,
  recoltari: readonly RecoltareManopera[],
  cheltuieli: readonly CheltuialaManopera[],
): PlanZi {
  const ziua = String(zi).slice(0, 10)
  const suma = round2(
    recoltari.filter((r) => String(r.data).slice(0, 10) === ziua).reduce((t, r) => t + (Number(r.valoare_munca_lei) || 0), 0),
  )
  const cheie = cheieManoperaZi(ziua)
  const automate = cheltuieli
    .filter((c) => String(c.data).slice(0, 10) === ziua)
    .filter((c) => c.auto_cheie === cheie || (!c.auto_cheie && esteRandManopera(c)))
    .sort(
      (a, b) =>
        Number(Boolean(!a.auto_cheie)) - Number(Boolean(!b.auto_cheie)) ||
        String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')),
    )
  if (suma <= 0) return { suma: 0, pastrat: null, sterse: automate.map((c) => c.id), creeaza: false }
  const [pastrat, ...rest] = automate
  return { suma, pastrat: pastrat?.id ?? null, sterse: rest.map((c) => c.id), creeaza: !pastrat }
}

export type StareManoperaZi = 'ok' | 'lipsa' | 'diferita' | 'fara_recoltari'

export interface ZiManopera {
  zi: string
  munca: number
  cheltuiala: number
  stare: StareManoperaZi
}

/**
 * Zilele în care cheltuiala automată nu se potrivește cu munca din recoltări: lipsă, altă sumă, sau cheltuială
 * într-o zi fără muncă. Zilele în regulă nu apar.
 */
export function zileManoperaGresite(
  recoltari: readonly RecoltareManopera[],
  cheltuieli: readonly CheltuialaManopera[],
): ZiManopera[] {
  const munca = new Map<string, number>()
  for (const r of recoltari) {
    const zi = String(r.data).slice(0, 10)
    munca.set(zi, round2((munca.get(zi) ?? 0) + (Number(r.valoare_munca_lei) || 0)))
  }
  const cheltuit = new Map<string, number>()
  for (const c of cheltuieli) {
    if (!esteRandManopera(c)) continue
    const zi = String(c.data).slice(0, 10)
    cheltuit.set(zi, round2((cheltuit.get(zi) ?? 0) + (Number(c.suma_lei) || 0)))
  }
  const zile = [...new Set([...munca.keys(), ...cheltuit.keys()])].sort()
  const rezultat: ZiManopera[] = []
  for (const zi of zile) {
    const m = munca.get(zi) ?? 0
    const c = cheltuit.get(zi) ?? 0
    if (Math.abs(m - c) < 0.005) continue
    const stare: StareManoperaZi = m <= 0 ? 'fara_recoltari' : c <= 0 ? 'lipsa' : 'diferita'
    rezultat.push({ zi, munca: m, cheltuiala: c, stare })
  }
  return rezultat
}
