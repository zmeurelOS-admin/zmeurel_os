import { describe, expect, it } from 'vitest'

import { citesteMagazieSiIesiri, citesteProfitAni, profitParcela, type ClientCitireProfit } from '@/lib/rapoarte/date-profit'
import { profitPeParcele } from '@/lib/rapoarte/profit-parcela'

/** Client fals: rândurile tabelului, cu `in` și paginarea lui `toateRandurile` (`order` + `range`). */
function clientFals(tabele: Record<string, Array<Record<string, unknown>> | 'eroare'>, cerute: string[] = []): ClientCitireProfit {
  return {
    from: (tabel: string) => ({
      select: (coloane: string) => {
        cerute.push(`${tabel}?${coloane}`)
        const randuri = tabele[tabel]
        const raspuns = (lista: Array<Record<string, unknown>> | 'eroare') =>
          lista === 'eroare' ? { data: null, error: { message: 'lipsă' } } : { data: lista, error: null }
        const interogare = (lista: Array<Record<string, unknown>> | 'eroare') => {
          const q = {
            then: <R,>(ok: (v: ReturnType<typeof raspuns>) => R) => Promise.resolve(raspuns(lista)).then(ok),
            in: (coloana: string, valori: string[]) => interogare(lista === 'eroare' ? lista : lista.filter((rand) => valori.includes(String(rand[coloana])))),
            order: () => q,
            eq: () => q,
            range: (de: number, pana: number) => interogare(lista === 'eroare' ? lista : lista.slice(de, pana + 1)),
          }
          return q
        }
        return interogare(randuri ?? [])
      },
    }),
  } as unknown as ClientCitireProfit
}

const magazie = [
  { produs_id: 'pr1', tip: 'intrare', cantitate: 10, data: '2026-03-01', created_at: '2026-03-01T08:00:00Z', pret_total_lei: 500, aplicare_produs_id: null },
  { produs_id: 'pr1', tip: 'iesire_tratament', cantitate: -2, data: '2026-05-01', created_at: '2026-05-01T08:00:00Z', pret_total_lei: null, aplicare_produs_id: 'ap1' },
]

describe('datele profitului pe parcelă (promptul 36, §A6)', () => {
  it('ieșirile din Magazie primesc parcela aplicării (ieșire → produsul aplicării → aplicarea)', async () => {
    const rezultat = await citesteMagazieSiIesiri(
      clientFals({
        magazie_miscari: magazie,
        aplicari_tratament_produse: [{ id: 'ap1', aplicare_id: 'a1' }],
        aplicari_tratament: [{ id: 'a1', parcela_id: 'p1' }],
      }),
    )
    expect(rezultat.magazieMiscari).toHaveLength(2)
    expect(rezultat.magazieMiscari[0]).toMatchObject({ produs_id: 'pr1', tip: 'intrare', cantitate: 10, pret_total_lei: 500 })
    expect(rezultat.iesiriParcele).toEqual([{ produs_id: 'pr1', cantitate: -2, data: '2026-05-01', parcela_id: 'p1' }])
  })

  it('fără tabelul Magaziei (fără migrare sau operator): liste goale', async () => {
    expect(await citesteMagazieSiIesiri(clientFals({ magazie_miscari: 'eroare' }))).toEqual({ magazieMiscari: [], iesiriParcele: [], cheltuieliMagazie: [] })
  })

  it('pe toți anii: aceleași cifre ca profitPeParcele, peste 1.000 de rânduri, cu coloanele noi doar când există', async () => {
    const multe = Array.from({ length: 1005 }, (_, i) => ({ id: `r${i}`, data: '2026-06-10', parcela_id: 'p1', culegator_id: 'c1', kg_cal1: 1, kg_cal2: 0, valoare_munca_lei: 0 }))
    const recoltari = [...multe, { id: 'vechi', data: '2025-06-10', parcela_id: 'p1', culegator_id: 'c1', kg_cal1: 500, kg_cal2: 0, valoare_munca_lei: 100 }]
    const vanzari = [{ id: 'v1', data: '2025-12-30', client_id: null, cantitate_kg: 50, pret_lei_kg: 20, status_plata: 'platit', data_incasare: '2026-01-05' }]
    const cheltuieli = [{ id: 'ch1', data: '2026-04-01', categorie: 'Diverse', suma_lei: 1000, parcela_id: 'p1' }]
    const parcele = [{ id: 'p1', nume_parcela: 'Maravilla', nr_plante: 100, rol: null }]
    const tabele = {
      recoltari,
      vanzari,
      cheltuieli_diverse: cheltuieli,
      parcele,
      investitii: [],
      configurari_parcela_sezon: [{ parcela_id: 'p1', an: 2025, nr_plante_sezon: 50 }],
      magazie_miscari: 'eroare' as const,
    }

    const cerute: string[] = []
    const ani = await citesteProfitAni(clientFals(tabele, cerute), '2026-12-13', { cheltuieliParcela: true, estimareParcela: true })
    expect(ani.map((item) => item.an)).toEqual([2026, 2025])
    expect(ani[0]!.profit).toEqual(
      profitPeParcele({ recoltari, parcele, vanzari, cheltuieli, miscariMagazie: [], iesiri: [], start: '2026-01-01', end: '2026-12-13' }),
    )
    const parcela = profitParcela(ani[0]!.profit, 'p1')
    expect(parcela.rand).toMatchObject({ kg: 1005, venit: 20100, alte: 1000, directe: 1000 })
    // 2025: plantele ținute minte, nu cele de azi.
    expect(ani[1]!.profit.parcele[0]).toMatchObject({ kg: 500, kgPePlanta: 10, planteDeAzi: false })
    expect(cerute.some((cerere) => cerere.startsWith('cheltuieli_diverse?') && cerere.includes('parcela_id'))).toBe(true)

    const faraMigrare: string[] = []
    await citesteProfitAni(clientFals(tabele, faraMigrare), '2026-12-13', { cheltuieliParcela: false, estimareParcela: false })
    expect(faraMigrare.filter((cerere) => cerere.startsWith('cheltuieli_diverse?')).some((cerere) => cerere.includes('parcela_id'))).toBe(false)
    expect(faraMigrare.some((cerere) => cerere.startsWith('configurari_parcela_sezon?'))).toBe(false)
  })
})
