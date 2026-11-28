/**
 * Material săditor pe desktop (promptul 36, §A5): starea, soiurile, bucățile, restul de încasat și rândurile
 * tabelului. Pur, testat. Aceleași reguli ca lista de pe telefon (`VanzariButasiPageClient`): restul = total − avans,
 * cel puțin 0; comenzile vechi fără rânduri de soi au soiul și cantitatea pe comandă.
 */
import type { VanzareButasi } from '@/lib/supabase/queries/vanzari-butasi'

export type StareButasi = 'Nouă' | 'În curs' | 'Livrată' | 'Anulată'

export function stareComandaButasi(status: string): StareButasi {
  if (status === 'livrata') return 'Livrată'
  if (status === 'anulata') return 'Anulată'
  if (status === 'confirmata' || status === 'pregatita') return 'În curs'
  return 'Nouă'
}

export function esteDeLivrat(comanda: Pick<VanzareButasi, 'status'>): boolean {
  return comanda.status !== 'livrata' && comanda.status !== 'anulata'
}

export function restComanda(comanda: Pick<VanzareButasi, 'total_lei' | 'avans_suma'>): number {
  return Math.max(0, Number(comanda.total_lei || 0) - Number(comanda.avans_suma || 0))
}

export interface SoiComanda {
  soi: string
  cantitate: number
  pretUnitar: number | null
}

export function soiuriComanda(comanda: Pick<VanzareButasi, 'items' | 'soi_butasi' | 'cantitate_butasi' | 'pret_unitar_lei'>): SoiComanda[] {
  if (comanda.items?.length) {
    return comanda.items.map((item) => ({ soi: item.soi, cantitate: Number(item.cantitate || 0), pretUnitar: Number.isFinite(Number(item.pret_unitar)) ? Number(item.pret_unitar) : null }))
  }
  if (comanda.soi_butasi) return [{ soi: comanda.soi_butasi, cantitate: Number(comanda.cantitate_butasi || 0), pretUnitar: Number(comanda.pret_unitar_lei) || null }]
  return []
}

export interface RandTabelButasi {
  id: string
  client: string
  dataComanda: string
  livrare: string | null
  soiuri: string
  bucati: number
  total: number
  rest: number
  stare: StareButasi
}

export function randuriTabelButasi(comenzi: readonly VanzareButasi[], numeClient: (comanda: VanzareButasi) => string): RandTabelButasi[] {
  return comenzi.map((comanda) => {
    const soiuri = soiuriComanda(comanda)
    return {
      id: comanda.id,
      client: numeClient(comanda),
      dataComanda: (comanda.data_comanda ?? '').slice(0, 10),
      livrare: comanda.data_livrare_estimata?.slice(0, 10) ?? null,
      soiuri: soiuri.map((item) => item.soi).join(', '),
      bucati: soiuri.reduce((suma, item) => suma + item.cantitate, 0),
      total: Number(comanda.total_lei || 0),
      rest: comanda.status === 'anulata' ? 0 : restComanda(comanda),
      stare: stareComandaButasi(comanda.status),
    }
  })
}
