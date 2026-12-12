/**
 * Recunoașterea erorii „coloana lipsește”. Fără client Supabase: o folosesc și serverul (raportul public, cronurile), și
 * browserul. `src/lib/schema-features.ts`, care verifică grupurile de coloane din browser, o reexportă.
 */
const MISSING_COLUMN_CODES = new Set(['42703', 'PGRST204'])

export type ProbeError = { code?: string; message?: string } | null

/** Coloana lipsește (și nu e o altă eroare: rețea, drepturi). */
export function isMissingColumnError(error: ProbeError): boolean {
  if (!error) return false
  if (error.code && MISSING_COLUMN_CODES.has(error.code)) return true
  return /column .* does not exist|could not find the .* column/i.test(error.message ?? '')
}
