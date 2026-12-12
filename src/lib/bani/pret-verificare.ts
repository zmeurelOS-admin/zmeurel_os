/**
 * „Sigur?” la prețuri ciudate (promptul 38-financiar, §1).
 *
 * Pragurile sunt implicit relative la prețul standard al perioadei active: sub 50% sau peste 200% (la 30 lei/kg:
 * sub 15 și peste 60). Așa merg și la fermele cu roșii sau castraveți, unde 8–10 lei/kg e preț normal. În Setări →
 * Preț standard se pot pune valori fixe (`tenant_settings.pret_prag_minim_lei_kg` / `pret_prag_maxim_lei_kg`);
 * fiecare prag fix înlocuiește doar pragul relativ corespunzător.
 *
 * Funcții pure: le folosesc comanda, vânzarea rapidă, „Din mesaj” și raportul anual.
 */
import { formatLeiKg } from '@/lib/format-ro'

export const PRAG_MINIM_RELATIV = 0.5
export const PRAG_MAXIM_RELATIV = 2

export interface PraguriFixe {
  minim: number | null
  maxim: number | null
}

export interface PraguriPret {
  minim: number
  maxim: number
  /** Prețul standard față de care s-au socotit pragurile relative. */
  standard: number
  minimFix: boolean
  maximFix: boolean
}

export type VerdictPret = 'ok' | 'sub' | 'peste' | 'lipsa'

const pozitiv = (value: number | null | undefined): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null

const round2 = (value: number) => Math.round(value * 100) / 100

/** Pragurile fermei: cele fixe din Setări, unde există, altfel cele relative la prețul standard. */
export function praguriPret(standardActiv: number, fixe?: PraguriFixe | null): PraguriPret {
  const standard = pozitiv(standardActiv) ?? 0
  const minimFix = pozitiv(fixe?.minim)
  const maximFix = pozitiv(fixe?.maxim)
  return {
    minim: minimFix ?? round2(standard * PRAG_MINIM_RELATIV),
    maxim: maximFix ?? round2(standard * PRAG_MAXIM_RELATIV),
    standard,
    minimFix: minimFix !== null,
    maximFix: maximFix !== null,
  }
}

/**
 * Prețul față de praguri. Fără preț (gol, 0, negativ): `lipsa`. Fără niciun prag cunoscut (preț standard 0 și fără
 * praguri fixe): `ok`, nu avertizăm la întâmplare. Pragurile sunt exclusive: exact la prag e `ok`.
 */
export function verificaPret(pret: number | null | undefined, praguri: PraguriPret): VerdictPret {
  const valoare = pozitiv(pret)
  if (valoare === null) return 'lipsa'
  if (praguri.minim > 0 && valoare < praguri.minim) return 'sub'
  if (praguri.maxim > 0 && valoare > praguri.maxim) return 'peste'
  return 'ok'
}

export interface TextSigur {
  titlu: string
  detaliu: string
}

/** Textul avertismentului, sau `null` când prețul e în regulă (sau lipsește: acolo câmpul își spune singur). */
export function textSigur(pret: number | null | undefined, praguri: PraguriPret): TextSigur | null {
  const verdict = verificaPret(pret, praguri)
  if (verdict === 'ok' || verdict === 'lipsa') return null
  const valoare = formatLeiKg(Number(pret))
  if (verdict === 'sub') {
    return {
      titlu: 'Sigur? Prețul e foarte mic',
      detaliu: praguri.minimFix
        ? `${valoare} e sub pragul de ${formatLeiKg(praguri.minim)} pus în Setări.`
        : `${valoare} e mult sub prețul standard (${formatLeiKg(praguri.standard)}).`,
    }
  }
  return {
    titlu: 'Sigur? Prețul e foarte mare',
    detaliu: praguri.maximFix
      ? `${valoare} e peste pragul de ${formatLeiKg(praguri.maxim)} pus în Setări.`
      : `${valoare} e mult peste prețul standard (${formatLeiKg(praguri.standard)}).`,
  }
}

/** Prețul e în regulă sau a fost confirmat exact așa („Da, e corect”). */
export function pretAcceptat(pret: number | null | undefined, praguri: PraguriPret, confirmat: number | null): boolean {
  const verdict = verificaPret(pret, praguri)
  if (verdict === 'ok') return true
  if (verdict === 'lipsa') return false
  return confirmat !== null && round2(confirmat) === round2(Number(pret))
}
