/** Textele comune ale registrului: titlul, perioada, numele fișierului, capul tabelului (ecran, PDF, Excel). */
import { capitalizeRo, monthYearRo } from '@/lib/format-ro'
import { dataRo } from '@/lib/rapoarte/export'

import type { AntetRegistru, Registru } from './tipuri'

export const TITLU_REGISTRU = 'Registru-jurnal de încasări și plăți'
export const COD_REGISTRU = 'cod 14-1-1/b'
/** Sub tabel, în ecran. */
export const NOTA_REGISTRU = 'Registrul e întocmit din ce ai notat în caiet. Verifică-l cu contabilul înainte să-l depui.'
export const NOTA_NEINCLUSE = 'Subvențiile, aporturile tale și creditele nu se notează în caiet, deci nu sunt aici.'

/** Capul modelului oficial (OMFP 170/2015), numerotat 0–7. */
export const COLOANE_OFICIALE = ['Nr. crt.', 'Data operațiunii', 'Documentul (fel, număr)', 'Explicații', 'Numerar', 'Bancă', 'Numerar', 'Bancă'] as const

/** Ce se exportă: anul întreg sau o lună (`registruPeLuna`). */
export interface ExportRegistru {
  registru: Registru
  antet: AntetRegistru
  /** `AAAA-LL` sau `null` = tot anul. */
  luna: string | null
  /** `AAAA-LL-ZZ` */
  azi: string
}

/** `2026-06` → „Iunie 2026”. */
export const numeLuna = (luna: string): string => capitalizeRo(monthYearRo(Number(luna.slice(0, 4)), Number(luna.slice(5, 7))))

export function perioadaRegistru({ registru, luna, azi }: Pick<ExportRegistru, 'registru' | 'luna' | 'azi'>): string {
  if (luna) return azi.startsWith(luna) ? `${numeLuna(luna)}, până la ${dataRo(azi)}` : numeLuna(luna)
  return azi.startsWith(`${registru.an}-`) ? `1 ianuarie – ${dataRo(azi)}` : `Anul ${registru.an}`
}

/** `registru-incasari-plati-2026`, `registru-incasari-plati-2026-06` (fără extensie). */
export const numeFisierRegistru = ({ registru, luna }: Pick<ExportRegistru, 'registru' | 'luna'>): string => `registru-incasari-plati-${luna ?? registru.an}`
