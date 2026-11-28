import { DESTRUCTIVE_STEP_UP_HEADER } from '@/lib/auth/destructive-action-step-up-contract'

/**
 * Antetele `x-caiet-*` pe care le pune DOAR proxy-ul (identitate, fermă, drepturi) pentru layout și pagini. Orice
 * valoare trimisă de browser cu aceste nume se șterge la intrare, ca paginile să nu creadă nimic venit din afară.
 *
 * Promptul 36, §B3: până atunci prefixul era `x-zmeurel-`. Se șterg la intrare AMBELE prefixe, ca un antet vechi
 * trimis din browser să nu ajungă niciodată la vreun cod care l-ar mai citi.
 */
export const PREFIX_ANTET_PROXY = 'x-caiet-'
/** Prefixul de dinainte de promptul 36 (excepție în `scripts/check-brand.mjs`). */
const PREFIX_ANTET_VECHI = 'x-zmeurel-'

/** Numele antetelor puse de proxy (`src/proxy.ts`) și citite de `(dashboard)/layout.tsx` și de pagini. */
export const ANTET = {
  userId: `${PREFIX_ANTET_PROXY}user-id`,
  userEmail: `${PREFIX_ANTET_PROXY}user-email`,
  tenantId: `${PREFIX_ANTET_PROXY}tenant-id`,
  memberRole: `${PREFIX_ANTET_PROXY}member-role`,
  memberModules: `${PREFIX_ANTET_PROXY}member-modules`,
  accessModule: `${PREFIX_ANTET_PROXY}access-module`,
  accessLevel: `${PREFIX_ANTET_PROXY}access-level`,
} as const

/** Nivelul de acces pe un modul anume (`x-caiet-access-level-<modul>`). */
export function antetNivelModul(modul: string): string {
  return `${PREFIX_ANTET_PROXY}access-level-${modul}`
}

/**
 * Numele vechi al confirmării pentru ștergeri. Un tab deschis înainte de deploy (cu JS-ul vechi) îl trimite încă:
 * rutele îl citesc după cel nou (`citesteTokenStepUp`), iar proxy-ul nu-l șterge.
 */
export const DESTRUCTIVE_STEP_UP_HEADER_VECHI = `${PREFIX_ANTET_VECHI}step-up-token`

/**
 * Excepțiile: antete trimise intenționat de client și citite de rutele API.
 * - `x-caiet-step-up-token` (`DESTRUCTIVE_STEP_UP_HEADER`) și numele lui vechi: confirmarea pentru ștergeri (GDPR,
 *   resetul fermei).
 * (Altele nu există; un antet nou trimis de client se adaugă aici.)
 */
export const ANTETE_TRIMISE_DE_CLIENT: ReadonlySet<string> = new Set([DESTRUCTIVE_STEP_UP_HEADER, DESTRUCTIVE_STEP_UP_HEADER_VECHI])

export function stripProxyOwnedHeaders(headers: Headers): void {
  const toDelete: string[] = []
  headers.forEach((_value, name) => {
    const lower = name.toLowerCase()
    const alProxyului = lower.startsWith(PREFIX_ANTET_PROXY) || lower.startsWith(PREFIX_ANTET_VECHI)
    if (alProxyului && !ANTETE_TRIMISE_DE_CLIENT.has(lower)) toDelete.push(name)
  })
  toDelete.forEach((name) => headers.delete(name))
}

/** Tokenul de confirmare trimis de client: numele nou, apoi cel vechi. */
export function citesteTokenStepUp(headers: Headers): string | null {
  const token = headers.get(DESTRUCTIVE_STEP_UP_HEADER)?.trim() || headers.get(DESTRUCTIVE_STEP_UP_HEADER_VECHI)?.trim()
  return token || null
}
