/**
 * Producția estimată pe parcelă (promptul 44, §1): ce scrie omul, propunerea din anul trecut, cele două recolte,
 * progresul și ritmul. Funcții pure.
 *
 * - Estimarea se ține în kg, pe parcelă și an; kg pe plantă se calculează la afișare.
 * - Propunerea e doar o sugestie: nu se salvează fără „Salvează”.
 * - Recolta de vară (lăstari an 2) și cea de toamnă (an 1) se despart după o zi: cea pusă de om, altfel prima zi în
 *   care s-a notat coacerea pe lăstarul de an 1. Pauza de cules e doar o întrebare.
 * - „Încă ~N kg” = estimarea − recoltatul, cu zilele la ritmul ultimelor 7 zile.
 */
import { daysBetween, formatNumber, round2, shiftIso } from '@/lib/format-ro'
import type { ModLastari, RandStadiuLastar } from '@/lib/parcele/lastari'
import { normalizeStadiu } from '@/lib/parcele/stadii-canonic'

export const ZILE_RITM = 7
export const FORMULA_RITM = 'Rămas = estimarea minus cât ai cules. Zilele = rămas ÷ media pe zi din ultimele 7 zile.'

export interface EstimareSezon {
  parcela_id: string
  an: number
  estimare_kg: number | null
  estimare_kg_an2: number | null
  estimare_kg_an1: number | null
  nr_plante_sezon: number | null
  data_recolta_an1: string | null
}

export interface RecoltareEstimare {
  parcela_id: string | null
  data: string | null
  kg_cal1: number | null
  kg_cal2: number | null
}

const zi = (value: string | null | undefined) => String(value ?? '').slice(0, 10)
const pozitiv = (value: unknown): number | null => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : null
}
export const kgRecoltare = (rand: Pick<RecoltareEstimare, 'kg_cal1' | 'kg_cal2'>) =>
  (pozitiv(rand.kg_cal1) ?? 0) + (pozitiv(rand.kg_cal2) ?? 0)

// ─── Ce a scris omul ──────────────────────────────────────────────────────────

/** Estimarea pe toată parcela: cea scrisă pe total, altfel suma lăstarilor, doar când sunt amândoi. */
export function estimareTotala(estimare: EstimareSezon | null | undefined): number | null {
  if (!estimare) return null
  const total = pozitiv(estimare.estimare_kg)
  if (total !== null) return total
  const an2 = pozitiv(estimare.estimare_kg_an2)
  const an1 = pozitiv(estimare.estimare_kg_an1)
  return an2 !== null && an1 !== null ? round2(an2 + an1) : null
}

export function areEstimare(estimare: EstimareSezon | null | undefined): boolean {
  return Boolean(estimare) && [estimare!.estimare_kg, estimare!.estimare_kg_an2, estimare!.estimare_kg_an1].some((v) => pozitiv(v) !== null)
}

export const kgPePlanta = (kg: number | null, plante: number | null | undefined): number | null => {
  const n = pozitiv(plante)
  return kg !== null && n !== null ? round2(kg / n) : null
}

export const kgDinPlanta = (kgPlanta: number | null, plante: number | null | undefined): number | null => {
  const n = pozitiv(plante)
  return kgPlanta !== null && kgPlanta > 0 && n !== null ? round2(kgPlanta * n) : null
}

// ─── Recoltările ──────────────────────────────────────────────────────────────

/** Recoltările parcelei dintr-un an, până la `panaLa` inclusiv. */
export function recoltariParcela<T extends RecoltareEstimare>(recoltari: readonly T[], parcelaId: string, an: number, panaLa?: string): T[] {
  const start = `${an}-01-01`
  const end = panaLa && panaLa < `${an}-12-31` ? panaLa : `${an}-12-31`
  return recoltari.filter((rand) => {
    const ziua = zi(rand.data)
    return rand.parcela_id === parcelaId && ziua >= start && ziua <= end
  })
}

export const totalKg = (recoltari: readonly Pick<RecoltareEstimare, 'kg_cal1' | 'kg_cal2'>[]) =>
  round2(recoltari.reduce((sum, rand) => sum + kgRecoltare(rand), 0))

// ─── Cele două recolte ────────────────────────────────────────────────────────

export interface ZiToamna {
  zi: string
  sursa: 'pusa' | 'stadiu'
}

/**
 * Ziua din care recoltările anului sunt de pe lăstarii de an 1. Doar la parcelele cu „An 1 + an 2”.
 * `null` = recolta nu se poate despărți.
 */
export function ziToamna(input: {
  an: number
  mod: ModLastari | null
  estimare: EstimareSezon | null | undefined
  stadii: readonly RandStadiuLastar[]
}): ZiToamna | null {
  if (input.mod !== 'an1_an2') return null
  const pusa = zi(input.estimare?.data_recolta_an1)
  if (pusa && pusa.startsWith(`${input.an}-`)) return { zi: pusa, sursa: 'pusa' }
  const notate = input.stadii
    .filter((rand) => {
      if (rand.cohort !== 'primocane') return false
      const cod = normalizeStadiu(String(rand.stadiu ?? ''))
      return (cod === 'parga' || cod === 'maturitate') && zi(rand.data_observata).startsWith(`${input.an}-`)
    })
    .map((rand) => zi(rand.data_observata))
    .sort()
  return notate[0] ? { zi: notate[0], sursa: 'stadiu' } : null
}

export const PAUZA_MINIMA_ZILE = 7

/**
 * Sugestia pentru „Recolta de toamnă a început pe …”: prima zi de cules după cea mai lungă pauză de cel puțin 7 zile,
 * dacă ziua cade între 1 iulie și 30 septembrie. E doar o întrebare; nu se aplică singură.
 */
export function sugestiePauza(recoltari: readonly Pick<RecoltareEstimare, 'data'>[], an: number): { zi: string; pauza: number } | null {
  const zile = [...new Set(recoltari.map((rand) => zi(rand.data)).filter((ziua) => ziua.startsWith(`${an}-`)))].sort()
  let gasit: { zi: string; pauza: number } | null = null
  for (let i = 1; i < zile.length; i++) {
    const ziua = zile[i]!
    if (ziua < `${an}-07-01` || ziua > `${an}-09-30`) continue
    const pauza = daysBetween(zile[i - 1]!, ziua) ?? 0
    if (pauza >= PAUZA_MINIMA_ZILE && (!gasit || pauza > gasit.pauza)) gasit = { zi: ziua, pauza }
  }
  return gasit
}

/** Recolta de vară (înainte de `ziua`) și cea de toamnă (din `ziua`). */
export function imparteRecolte<T extends RecoltareEstimare>(recoltari: readonly T[], ziua: string): { an2: T[]; an1: T[] } {
  return {
    an2: recoltari.filter((rand) => zi(rand.data) < ziua),
    an1: recoltari.filter((rand) => zi(rand.data) >= ziua),
  }
}

// ─── Propunerea din anul trecut ───────────────────────────────────────────────

export interface Propunere {
  kg: number
  kgPePlanta: number | null
  /** Numărul de plante din anul trecut folosit la împărțire. */
  planteAnTrecut: number | null
  /** Plantele anului trecut nu erau ținute minte: s-au folosit cele de azi. */
  cuPlanteDeAzi: boolean
}

/** kg de anul trecut ÷ plantele de atunci × plantele de acum. Fără recoltări anul trecut: nimic. */
export function propunere(input: { kgAnTrecut: number; planteAnTrecut: number | null | undefined; planteAcum: number | null | undefined }): Propunere | null {
  const kgTrecut = pozitiv(input.kgAnTrecut)
  if (kgTrecut === null) return null
  const acum = pozitiv(input.planteAcum)
  const tinute = pozitiv(input.planteAnTrecut)
  const atunci = tinute ?? acum
  if (acum === null || atunci === null) return { kg: round2(kgTrecut), kgPePlanta: null, planteAnTrecut: atunci, cuPlanteDeAzi: false }
  return {
    kg: round2((kgTrecut / atunci) * acum),
    kgPePlanta: round2(kgTrecut / atunci),
    planteAnTrecut: atunci,
    cuPlanteDeAzi: tinute === null,
  }
}

// ─── Progresul ────────────────────────────────────────────────────────────────

export interface Progres {
  recoltat: number
  estimat: number
  procent: number
  /** Media pe zi din ultimele 7 zile (cu azi); `null` = nimic cules în ele. */
  kgPeZi: number | null
  ramas: number
  /** Câte zile ține „rămas” la ritmul acesta; `null` fără ritm sau fără rest. */
  zile: number | null
  peste: number
}

export function progres(input: { estimat: number; recoltari: readonly RecoltareEstimare[]; azi: string }): Progres {
  const panaAzi = input.recoltari.filter((rand) => zi(rand.data) <= input.azi)
  const recoltat = totalKg(panaAzi)
  const deLa = shiftIso(input.azi, -(ZILE_RITM - 1))
  const ultimele = totalKg(panaAzi.filter((rand) => zi(rand.data) >= deLa))
  const kgPeZi = ultimele > 0 ? round2(ultimele / ZILE_RITM) : null
  const ramas = round2(Math.max(0, input.estimat - recoltat))
  return {
    recoltat,
    estimat: input.estimat,
    procent: Math.round((recoltat / input.estimat) * 100),
    kgPeZi,
    ramas,
    zile: kgPeZi !== null && ramas > 0 ? Math.max(1, Math.round(ramas / kgPeZi)) : null,
    peste: round2(Math.max(0, recoltat - input.estimat)),
  }
}

/** „1 zi”, „5 zile”, „36 de zile”. */
export function textZile(n: number): string {
  if (n === 1) return '1 zi'
  const rest = n % 100
  return n >= 20 && (rest === 0 || rest >= 20) ? `${n} de zile` : `${n} zile`
}

const kgIntreg = (value: number) => formatNumber(value, 0)

/** „Recoltat 1.046 din ~1.800 kg (58 %)”. */
export function textProgres(p: Pick<Progres, 'recoltat' | 'estimat' | 'procent'>): string {
  return `Recoltat ${kgIntreg(p.recoltat)} din ~${kgIntreg(p.estimat)} kg (${p.procent} %)`
}

/** Rândul de ritm de sub progres; `null` = nimic de spus. */
export function textRitm(p: Progres): string | null {
  if (p.peste > 0) return `Ai trecut de estimare cu ${kgIntreg(p.peste)} kg.`
  if (p.ramas === 0) return 'Ai ajuns la estimare.'
  if (p.kgPeZi === null || p.zile === null) return null
  const peZi = formatNumber(p.kgPeZi, p.kgPeZi < 10 ? 1 : 0)
  return `În ultimele ${ZILE_RITM} zile: ${peZi} kg pe zi. La ritmul ăsta, încă ~${kgIntreg(p.ramas)} kg ar ține cam ${textZile(p.zile)}.`
}

/** Ce se scrie în celula „Estimat” din fișa de desktop: valoarea scurtă și detaliul din `title`. */
export function celulaEstimare(situatie: Pick<SituatieEstimare, 'total' | 'progres' | 'lastari'>): { valoare: string; titlu?: string; are: boolean } {
  const { total, progres: p, lastari } = situatie
  if (total !== null) {
    const titlu = p ? [textProgres(p), textRitm(p)].filter(Boolean).join(' · ') : undefined
    return { valoare: `~${kgIntreg(total)} kg${p ? ` · cules ${p.procent} %` : ''}`, titlu, are: true }
  }
  if (lastari.length > 0) {
    return { valoare: lastari.map((rand) => `${rand.lastar === 'an2' ? 'an 2' : 'an 1'} ~${kgIntreg(rand.estimat)} kg`).join(' · '), are: true }
  }
  return { valoare: '—', are: false }
}

// ─── Mai multe parcele ────────────────────────────────────────────────────────

export interface TotalEstimari {
  recoltat: number
  estimat: number
  procent: number
  /** Parcelele cu estimare, din cele socotite. */
  cuEstimare: number
  parcele: number
}

/**
 * Totalul pe mai multe parcele: doar cele cu estimare intră și la kg, și la estimare. `parcele` sunt cele de vânzare,
 * active. `null` = nicio estimare.
 */
export function totalEstimari(input: {
  parcele: readonly { id: string }[]
  estimari: readonly EstimareSezon[]
  recoltari: readonly RecoltareEstimare[]
  azi: string
}): TotalEstimari | null {
  const an = Number(input.azi.slice(0, 4))
  const peParcela = new Map(input.estimari.filter((e) => e.an === an).map((e) => [e.parcela_id, e]))
  let recoltat = 0
  let estimat = 0
  let cuEstimare = 0
  for (const parcela of input.parcele) {
    const total = estimareTotala(peParcela.get(parcela.id))
    if (total === null) continue
    cuEstimare += 1
    estimat += total
    recoltat += totalKg(recoltariParcela(input.recoltari, parcela.id, an, input.azi))
  }
  if (cuEstimare === 0) return null
  return {
    recoltat: round2(recoltat),
    estimat: round2(estimat),
    procent: Math.round((recoltat / estimat) * 100),
    cuEstimare,
    parcele: input.parcele.length,
  }
}

/** „pe 3 din 4 parcele”; `null` când toate au estimare. */
export function textAcoperire(total: Pick<TotalEstimari, 'cuEstimare' | 'parcele'>): string | null {
  return total.cuEstimare < total.parcele ? `pe ${total.cuEstimare} din ${total.parcele} parcele` : null
}

// ─── Situația unei parcele (ce arată fișa) ────────────────────────────────────

export type LastarRecolta = 'an2' | 'an1'

export const ETICHETA_LASTAR_RECOLTA: Record<LastarRecolta, string> = { an2: 'An 2 · vara', an1: 'An 1 · toamna' }

export interface SituatieLastar {
  lastar: LastarRecolta
  estimat: number
  /** `null` = recolta nu se poate despărți sau nu se văd recoltările. */
  progres: Progres | null
}

export interface SituatieEstimare {
  an: number
  estimare: EstimareSezon | null
  total: number | null
  progres: Progres | null
  lastari: SituatieLastar[]
  /** Ziua recoltei de toamnă din anul acesta. */
  toamna: ZiToamna | null
  anTrecut: {
    an: number
    kg: number
    toamna: ZiToamna | null
    /** Întrebarea din pauza de cules, doar cât ziua anului trecut nu se știe. */
    sugestie: { zi: string; pauza: number } | null
    planteTinute: number | null
  }
  propunere: Propunere | null
  propunereLastari: Record<LastarRecolta, Propunere | null> | null
}

export function situatieEstimare(input: {
  parcela: { id: string; nr_plante?: number | null }
  azi: string
  mod: ModLastari | null
  stadii: readonly RandStadiuLastar[]
  estimari: readonly EstimareSezon[]
  /** Recoltările parcelei din anul acesta și din anul trecut (pot fi și mai multe; se filtrează). */
  recoltari: readonly RecoltareEstimare[]
  vedeRecoltari: boolean
}): SituatieEstimare {
  const an = Number(input.azi.slice(0, 4))
  const { parcela, mod, stadii, estimari } = input
  const randul = (cerut: number) => estimari.find((e) => e.parcela_id === parcela.id && e.an === cerut) ?? null
  const estimare = randul(an)
  const trecut = randul(an - 1)
  const total = estimareTotala(estimare)
  const acum = recoltariParcela(input.recoltari, parcela.id, an, input.azi)
  const atunci = recoltariParcela(input.recoltari, parcela.id, an - 1)
  const toamna = ziToamna({ an, mod, estimare, stadii })
  const toamnaTrecut = ziToamna({ an: an - 1, mod, estimare: trecut, stadii })

  const parti = toamna ? imparteRecolte(acum, toamna.zi) : null
  const lastari = (['an2', 'an1'] as const).flatMap<SituatieLastar>((lastar) => {
    const estimat = pozitiv(lastar === 'an2' ? estimare?.estimare_kg_an2 : estimare?.estimare_kg_an1)
    if (estimat === null) return []
    return [{ lastar, estimat, progres: parti && input.vedeRecoltari ? progres({ estimat, recoltari: parti[lastar], azi: input.azi }) : null }]
  })

  const kgTrecut = input.vedeRecoltari ? totalKg(atunci) : 0
  const planteTinute = pozitiv(trecut?.nr_plante_sezon)
  const dinAnTrecut = (kg: number) => propunere({ kgAnTrecut: kg, planteAnTrecut: planteTinute, planteAcum: parcela.nr_plante })
  const partiTrecut = toamnaTrecut ? imparteRecolte(atunci, toamnaTrecut.zi) : null

  return {
    an,
    estimare,
    total,
    progres: total !== null && input.vedeRecoltari ? progres({ estimat: total, recoltari: acum, azi: input.azi }) : null,
    lastari,
    toamna,
    anTrecut: {
      an: an - 1,
      kg: kgTrecut,
      toamna: toamnaTrecut,
      sugestie: mod === 'an1_an2' && !toamnaTrecut && kgTrecut > 0 ? sugestiePauza(atunci, an - 1) : null,
      planteTinute,
    },
    propunere: dinAnTrecut(kgTrecut),
    propunereLastari:
      mod === 'an1_an2' && partiTrecut && input.vedeRecoltari
        ? { an2: dinAnTrecut(totalKg(partiTrecut.an2)), an1: dinAnTrecut(totalKg(partiTrecut.an1)) }
        : null,
  }
}
