/**
 * Domeniile conturilor ascunse (promptul 36, §B2): sursa unică.
 *
 * - Demo: conturile din „Încearcă demo” (`/api/auth/beta-guest`). O fermă e demo DOAR dacă emailul proprietarului e pe
 *   un domeniu demo (curățarea demo-urilor, `src/lib/tenant/demo-cleanup.ts`; notificările zilnice; bannerul demo).
 * - Operator: contul ascuns, fără parolă, al operatorului intrat din link (`src/lib/farm-members/operator-link*.ts`).
 *   Aplicația nu trimite niciodată email la el.
 *
 * Conturile NOI se creează pe domeniile `caietulfermei.local`. Cele create înainte de promptul 36 rămân pe domeniile
 * vechi (nu se rescriu nici în `auth.users`, nici în `profiles`), deci codul le recunoaște pe amândouă, pentru totdeauna.
 * Domeniile vechi stau doar aici (excepție în `scripts/check-brand.mjs`).
 */

export const DOMENIU_DEMO = 'demo.caietulfermei.local'
export const DOMENIU_OPERATOR = 'operator.caietulfermei.local'

/** Domeniul vechi al demo-urilor: conturi create înainte de promptul 36. */
const DOMENIU_DEMO_VECHI = 'demo.zmeurel.local'
/** Domeniul vechi al operatorilor din link: conturi create înainte de promptul 36. */
const DOMENIU_OPERATOR_VECHI = 'operator.zmeurel.local'

export const DOMENII_DEMO: readonly string[] = [DOMENIU_DEMO, DOMENIU_DEMO_VECHI]
export const DOMENII_OPERATOR: readonly string[] = [DOMENIU_OPERATOR, DOMENIU_OPERATOR_VECHI]

function normalizeaza(email: string | null | undefined): string {
  return String(email ?? '').trim().toLowerCase()
}

function peDomeniu(email: string | null | undefined, domenii: readonly string[]): boolean {
  const curat = normalizeaza(email)
  if (!curat) return false
  return domenii.some((domeniu) => curat.endsWith(`@${domeniu}`))
}

/** Cont demo, pe domeniul nou sau pe cel vechi (fără majuscule și spații). */
export function esteEmailDemo(email: string | null | undefined): boolean {
  return peDomeniu(email, DOMENII_DEMO)
}

/** Contul ascuns al unui operator din link, pe domeniul nou sau pe cel vechi. */
export function esteEmailOperator(email: string | null | undefined): boolean {
  return peDomeniu(email, DOMENII_OPERATOR)
}

/** Demo sau operator din link: adrese interne, nerutabile. */
export function esteEmailAscuns(email: string | null | undefined): boolean {
  return esteEmailDemo(email) || esteEmailOperator(email)
}

/** Emailul unui cont demo nou: `guest+<token>@demo.caietulfermei.local`. */
export function emailDemoNou(token: string): string {
  return `guest+${token}@${DOMENIU_DEMO}`
}

/** Emailul unui operator nou din link: `op-<id>@operator.caietulfermei.local`. */
export function emailOperatorNou(id: string): string {
  return `op-${id}@${DOMENIU_OPERATOR}`
}
