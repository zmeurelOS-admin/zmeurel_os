/** De unde a venit comanda de material săditor. Fără client Supabase: îl folosește și pagina de server. */
export const SURSE_COMANDA_BUTASI = ['whatsapp', 'telefon', 'messenger', 'instagram', 'facebook', 'personal', 'altul'] as const

export type SursaComandaButasi = (typeof SURSE_COMANDA_BUTASI)[number]

export function isSursaComandaButasi(value: unknown): value is SursaComandaButasi {
  return typeof value === 'string' && (SURSE_COMANDA_BUTASI as readonly string[]).includes(value)
}
