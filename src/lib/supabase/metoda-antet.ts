import type { MetodaPlata } from '@/lib/rapoarte/registru/tipuri'

/** Antetul citit de triggerele jurnalului de încasări (`metoda_din_antet`, migrarea `20261214100000`). */
export const ANTET_METODA = 'x-caiet-metoda'

/**
 * Pune metoda de plată pe cererea care notează banii, fără să schimbe funcția SQL chemată. Nenotată = fără antet:
 * banii se notează la fel, metoda rămâne goală. Fără migrare, baza de date îl ignoră.
 */
export function cuMetoda<T>(cerere: T, metoda: MetodaPlata | null | undefined): T {
  const cuAntet = cerere as { setHeader?: (nume: string, valoare: string) => T }
  return metoda && typeof cuAntet?.setHeader === 'function' ? cuAntet.setHeader(ANTET_METODA, metoda) : cerere
}
