/**
 * Un loc pentru vreme (promptul 56, §3): amândouă coordonatele, în limite și nu 0, 0. `Number(null)` e `0`, deci o
 * coordonată lipsă nu se convertește niciodată fără această verificare. Aceeași regulă ca în Edge Function
 * (`supabase/functions/_shared/meteo-loc.ts`, care rulează în Deno și nu se poate importa de aici).
 */
function coordonata(value: unknown, limita: number): number | null {
  if (typeof value === 'string' && value.trim() === '') return null
  if (typeof value !== 'number' && typeof value !== 'string') return null
  const numar = Number(value)
  return Number.isFinite(numar) && Math.abs(numar) <= limita ? numar : null
}

export function locValid(lat: unknown, lon: unknown): { lat: number; lon: number } | null {
  const a = coordonata(lat, 90)
  const b = coordonata(lon, 180)
  return a === null || b === null || (a === 0 && b === 0) ? null : { lat: a, lon: b }
}
