/** Tipul clientului. Fără client Supabase: îl folosește și pagina de server Clienți. */
export type ClientTip = 'standard' | 'patiserie' | 'magazin'

export function normalizeClientTip(value: string | null | undefined): ClientTip {
  return value === 'patiserie' || value === 'magazin' ? value : 'standard'
}
