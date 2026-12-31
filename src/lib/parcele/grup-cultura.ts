/**
 * Grupul biologic al unei culturi, din textul scris pe parcelă: aceeași normalizare ca numele culturilor
 * (`cheieCultura`), ca „Mere”, „Măr” și „meri” să aibă aceleași stadii. Fără React și fără Supabase.
 */
import { isValidCropCod } from '@/lib/crops/crop-codes'
import { cheieCultura } from '@/lib/parcele/culturi-ferma'
import { getGrupBiologicForCropCod, type GrupBiologic } from '@/lib/parcele/stadii-canonic'

/** Culturile mari nu sunt în `crop-codes`; soia și rapița fac păstăi. */
const GRUP_CULTURI_MARI: Record<string, GrupBiologic> = {
  grau: 'culturi_mari',
  porumb: 'culturi_mari',
  orz: 'culturi_mari',
  ovaz: 'culturi_mari',
  'floarea soarelui': 'culturi_mari',
  soia: 'leguminoase',
  rapita: 'leguminoase',
}

/** `null` = cultură necunoscută sau text gol. „Roșii, Castraveți” (solar cu mai multe culturi) = prima. */
export function grupDinCultura(text: string | null | undefined): GrupBiologic | null {
  const cheie = cheieCultura(String(text ?? '').split(',')[0])
  if (!cheie) return null
  return isValidCropCod(cheie) ? getGrupBiologicForCropCod(cheie) : (GRUP_CULTURI_MARI[cheie] ?? null)
}
