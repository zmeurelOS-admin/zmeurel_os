import type { AntetRegistru, RandJurnal, Registru, Sume } from '@/lib/rapoarte/registru'

/** Aceleași date și acțiuni pentru telefon și desktop. */
export interface VedereRegistruProps {
  /** Registrul perioadei alese (anul sau `registruPeLuna`). */
  registru: Registru
  /** `AAAA-LL` sau `null` = tot anul. */
  luna: string | null
  antet: AntetRegistru
  /** „Iunie 2026” / „2026”. */
  eticheta: string
  /** De la 1 ianuarie până la sfârșitul perioadei alese. */
  cumulat: Sume
  sePoateNota: boolean
  navigare: { etichetaInapoi: string; etichetaInainte: string; onInapoi: () => void; onInainte: () => void; inainteDezactivat: boolean }
  onTip: (tip: 'luna' | 'an') => void
  onLuna: (luna: string) => void
  onRand: (rand: RandJurnal) => void
  onAntet: () => void
  onPdf: () => void
  onExcel: () => void
}
