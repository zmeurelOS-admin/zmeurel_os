/**
 * Locul pentru vreme (promptul 56, §3). O coordonată lipsă nu e 0: `Number(null)` e `0`, iar fermele fără loc primeau
 * vremea de la 0, 0 (28 °C în ianuarie) și coordonatele parcelelor nu mai erau citite. Funcții pure.
 */
import { asFiniteNumber } from './meteo-forecast.ts'

export type Loc = { lat: number; lon: number }

/** `null` = nu e un loc: lipsă, în afara limitelor sau 0, 0 („fără loc”, nu un punct din Golful Guineei). */
export function locValid(lat: unknown, lon: unknown): Loc | null {
  const a = asFiniteNumber(lat)
  const b = asFiniteNumber(lon)
  if (a === null || b === null || Math.abs(a) > 90 || Math.abs(b) > 180 || (a === 0 && b === 0)) return null
  return { lat: a, lon: b }
}

/** Răspunsul pentru o cerere fără utilizator autentificat: vremea, fără loc și fără identificatorul fermei. */
export function faraDateDeLoc<T extends { lat?: unknown; lon?: unknown; tenantId?: unknown }>(payload: T): Omit<T, 'lat' | 'lon' | 'tenantId'> {
  const { lat: _lat, lon: _lon, tenantId: _tenantId, ...rest } = payload
  return rest
}
