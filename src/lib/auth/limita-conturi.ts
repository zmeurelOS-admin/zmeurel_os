import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'

import { captureApiError } from '@/lib/monitoring/report-error'
import { createServiceRoleClient } from '@/lib/supabase/admin'

/**
 * Limita la conturile noi și la demo-uri (promptul 53, §6), ținută în bază: contorul din memorie nu ajută pe Vercel,
 * unde fiecare proces are memoria lui. Pragurile sunt în funcția SQL `ia_loc_cont_nou`.
 */

/** Adresa de internet a cererii. La IPv6, rețeaua casei (primele 64 de biți): restul se schimbă de la o clipă la alta. */
export function reteauaCererii(antete: Headers): string | null {
  const ip = (antete.get('x-forwarded-for') ?? '').split(',')[0].trim().replace(/^::ffff:(?=\d+\.)/i, '')
  if (isIP(ip) === 4) return /^(127\.|10\.|192\.168\.)/.test(ip) ? null : ip
  if (isIP(ip) !== 6 || ip === '::1') return null
  const [stanga, dreapta] = ip.toLowerCase().split('::')
  const grupe = stanga ? stanga.split(':') : []
  if (dreapta !== undefined) {
    const coada = dreapta ? dreapta.split(':') : []
    grupe.push(...Array<string>(8 - grupe.length - coada.length).fill('0'), ...coada)
  }
  return grupe.slice(0, 4).map((grupa) => grupa.replace(/^0+(?=.)/, '')).join(':')
}

/** HMAC cu o cheie care stă doar pe server: din amprentă nu se află adresa. */
export function amprentaRetelei(retea: string, cheie: string): string {
  return createHmac('sha256', cheie).update(`caiet:conturi-noi:${retea}`).digest('hex').slice(0, 32)
}

/**
 * `false` doar când baza spune sigur că sunt prea multe. Fără migrare, la orice eroare sau fără o adresă publică (local),
 * omul își face contul, iar eroarea se raportează.
 */
export async function areLocContNou(fel: 'cont' | 'demo', antete: Headers): Promise<boolean> {
  const retea = reteauaCererii(antete)
  if (!retea) return true
  try {
    const cheie = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!cheie) throw new Error('Lipsește cheia pentru amprentă.')
    const { data, error } = await createServiceRoleClient().rpc('ia_loc_cont_nou', {
      p_fel: fel,
      p_amprenta: amprentaRetelei(retea, cheie),
    })
    if (error) throw error
    return data !== false
  } catch (error) {
    captureApiError(error, { route: 'limita-conturi', tags: { fel } })
    return true
  }
}

export const TEXT_PREA_MULTE_CONTURI =
  'S-au făcut prea multe conturi de pe conexiunea ta de internet. Încearcă din nou peste o oră sau de pe altă conexiune.'
