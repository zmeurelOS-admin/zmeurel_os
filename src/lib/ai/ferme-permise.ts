/**
 * AI doar pentru fermele din `FERME_AI` (promptul 45): factura din poză, „Notează dintr-o frază”, „Din mesaj” și
 * chatul. Serverul hotărăște, pe ferma rezolvată ca peste tot (pentru operator, ferma în care lucrează): rutele
 * răspund 403 `AI_NEPERMIS` înainte de limită și de model, iar aplicația primește doar „da / nu” și ascunde butoanele.
 *
 * O fermă nouă se adaugă în listă. Doar pe server: nu importa fișierul în componente de client.
 */
import { apiError } from '@/lib/api/route-security'

export const FERME_AI: readonly string[] = ['99485d6b-f186-49db-a379-bb9a12d34968']

/**
 * Doar pentru testele smoke, pe un server local (`AI_FERMA_SIMULATA=1`): demo-ul lor e tratat ca fermă permisă, fără
 * să se scrie ceva la o fermă din listă. Pe Vercel nu are efect.
 */
const simulareLocala = () => process.env.AI_FERMA_SIMULATA === '1' && !process.env.VERCEL

export function fermaArePermisAI(tenantId: string | null | undefined): boolean {
  if (!tenantId) return false
  return FERME_AI.includes(tenantId) || simulareLocala()
}

export function raspunsAiNepermis() {
  return apiError(403, 'AI_NEPERMIS', 'AI-ul nu e disponibil pentru ferma ta.')
}
