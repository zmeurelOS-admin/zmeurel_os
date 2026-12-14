/**
 * Cantitatea de pe factură, în unitatea în care se ține produsul în Magazie (promptul 45, §1.3): ml → l, g → kg,
 * ambalaje („3 buc” × „1 L” = 3 l). Ce nu se poate socoti se cere, nu se presupune.
 */
import type { UnitateStoc } from '@/lib/magazie/unitati'

import { faraDiacritice, marimeDinDenumire } from './text'

export type UnitateFactura = 'kg' | 'g' | 'l' | 'ml' | 'ambalaj'

export function unitateFactura(unitate: string | null): UnitateFactura {
  const u = faraDiacritice(String(unitate ?? '').toLowerCase()).replace(/[^a-z]/g, '')
  if (u === 'kg' || u === 'kilogram' || u === 'kilograme') return 'kg'
  if (u === 'g' || u === 'gr' || u === 'gram' || u === 'grame') return 'g'
  if (u === 'l' || u === 'lt' || u === 'ltr' || u === 'litru' || u === 'litri') return 'l'
  if (u === 'ml') return 'ml'
  return 'ambalaj'
}

export type CantitateInStoc =
  | { cantitate: number }
  /** `marime` = cât are o bucată; `unitate` = factura e în kg, produsul în litri (sau invers). */
  | { lipsa: 'cantitate' | 'marime' | 'unitate' }

const rotunjit = (value: number) => Math.round(value * 1000) / 1000

export function cantitateInStoc(input: {
  cantitate: number | null
  unitate: string | null
  denumire: string
  unitateStoc: UnitateStoc
  /** Cât are o bucată, scris de om. */
  continut?: number | null
}): CantitateInStoc {
  const { cantitate, unitateStoc, continut } = input
  if (cantitate === null || !(cantitate > 0)) return { lipsa: 'cantitate' }
  const u = unitateFactura(input.unitate)

  if (u !== 'ambalaj') {
    const baza = u === 'kg' || u === 'g' ? 'kg' : 'l'
    if (baza !== unitateStoc) return { lipsa: 'unitate' }
    return { cantitate: rotunjit(u === 'g' || u === 'ml' ? cantitate / 1000 : cantitate) }
  }

  if (unitateStoc === 'buc') return { cantitate: rotunjit(cantitate) }
  if (continut !== null && continut !== undefined && continut > 0) return { cantitate: rotunjit(cantitate * continut) }
  const marime = marimeDinDenumire(input.denumire)
  if (marime && marime.unitate === unitateStoc) return { cantitate: rotunjit(cantitate * marime.continut) }
  return { lipsa: 'marime' }
}

/** Unitatea propusă pentru un produs care nu e încă în Magazie. */
export function unitatePentruProdusNou(denumire: string, unitate: string | null): UnitateStoc {
  const u = unitateFactura(unitate)
  if (u === 'kg' || u === 'g') return 'kg'
  if (u === 'l' || u === 'ml') return 'l'
  return marimeDinDenumire(denumire)?.unitate ?? 'buc'
}
