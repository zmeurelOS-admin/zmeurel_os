/**
 * Citirea tabelelor pentru „Descarcă ferma în Excel”, cu sesiunea omului (RLS rămâne), pe pagini. Un tabel care nu se
 * poate citi nu le oprește pe celelalte; unul care nu există încă în bază (migrare neaplicată) e pur și simplu gol.
 */
import { citesteTot, esteTabelLipsa, type ClientCitire } from '@/lib/supabase/toate-randurile'

import { TABELE_EXCEL, type DateExcel, type Rand, type TabelExcel } from './foi'

/** Coloanele care dau o ordine unică; restul tabelelor au `id`. */
const ORDINE: Partial<Record<TabelExcel, string[]>> = {
  analize_fructe_parcele: ['analiza_id', 'parcela_id'],
  magazie_produse: ['produs_id'],
}
const DEODATA = 4

type Interogare = {
  eq: (coloana: string, valoare: string) => Interogare
  or: (filtru: string) => Interogare
  order: (coloana: string, optiuni?: { ascending?: boolean }) => Interogare
  range: (de: number, pana: number) => PromiseLike<{ data: Rand[] | null; error: unknown }>
}

export async function citesteDateExcel(client: ClientCitire, tenantId: string, onProgress?: (gata: number, total: number) => void): Promise<DateExcel> {
  const date: DateExcel = { tabele: {}, picate: [] }
  const coada = [...TABELE_EXCEL]
  let gata = 0
  const lucreaza = async () => {
    for (let tabel = coada.shift(); tabel; tabel = coada.shift()) {
      try {
        const nume = tabel
        date.tabele[nume] = await citesteTot<Rand>((de, pana) => {
          const baza = client.from(nume).select('*') as unknown as Interogare
          // Catalogul de produse de tratament e comun (fără fermă); restul sunt doar rândurile fermei.
          const filtrata = nume === 'produse_fitosanitare' ? baza.or(`tenant_id.is.null,tenant_id.eq.${tenantId}`) : baza.eq('tenant_id', tenantId)
          return (ORDINE[nume] ?? ['id']).reduce((q, coloana) => q.order(coloana, { ascending: true }), filtrata).range(de, pana)
        })
      } catch (eroare) {
        if (!esteTabelLipsa(eroare)) date.picate.push(tabel)
      }
      gata += 1
      onProgress?.(gata, TABELE_EXCEL.length)
    }
  }
  await Promise.all(Array.from({ length: DEODATA }, lucreaza))
  return date
}
