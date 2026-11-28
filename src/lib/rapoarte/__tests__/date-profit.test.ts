import { describe, expect, it } from 'vitest'

import { citesteMagazieSiIesiri, citesteProfitAn, profitParcela, type ClientCitireProfit } from '@/lib/rapoarte/date-profit'
import { profitPeParcele } from '@/lib/rapoarte/profit-parcela'

/** Client fals: întoarce rândurile tabelului, filtrate după `in` / `gte`–`lte` dacă sunt cerute. */
function clientFals(tabele: Record<string, Array<Record<string, unknown>> | 'eroare'>): ClientCitireProfit {
  return {
    from: (tabel: string) => ({
      select: () => {
        const randuri = tabele[tabel]
        const raspuns = (lista: Array<Record<string, unknown>> | 'eroare') =>
          Promise.resolve(lista === 'eroare' ? { data: null, error: new Error('lipsă') } : { data: lista, error: null })
        const toate = raspuns(randuri ?? [])
        return Object.assign(toate, {
          in: (coloana: string, valori: string[]) => raspuns(randuri === 'eroare' ? 'eroare' : (randuri ?? []).filter((rand) => valori.includes(String(rand[coloana])))),
          gte: (coloana: string, de: string) => ({
            lte: (_c: string, pana: string) =>
              raspuns(randuri === 'eroare' ? 'eroare' : (randuri ?? []).filter((rand) => String(rand[coloana]) >= de && String(rand[coloana]) <= pana)),
          }),
        })
      },
    }),
  }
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
    expect(await citesteMagazieSiIesiri(clientFals({ magazie_miscari: 'eroare' }))).toEqual({ magazieMiscari: [], iesiriParcele: [] })
  })

  it('anul întreg: același rezultat ca profitPeParcele pe aceleași date; rândul parcelei și comunele', async () => {
    const recoltari = [
      { id: 'r1', data: '2026-06-10', parcela_id: 'p1', culegator_id: 'c1', kg_cal1: 100, kg_cal2: 0, valoare_munca_lei: 200 },
      { id: 'r0', data: '2025-06-10', parcela_id: 'p1', culegator_id: 'c1', kg_cal1: 999, kg_cal2: 0, valoare_munca_lei: 999 },
    ]
    const vanzari = [{ id: 'v1', data: '2025-12-30', client_id: null, cantitate_kg: 50, pret_lei_kg: 20, status_plata: 'platit', data_incasare: '2026-01-05' }]
    const cheltuieli = [{ id: 'ch1', data: '2026-04-01', categorie: 'Diverse', suma_lei: 1000 }]
    const parcele = [{ id: 'p1', nume_parcela: 'Maravilla', nr_plante: 100, rol: null }]
    const profit = await citesteProfitAn(
      clientFals({
        recoltari,
        vanzari,
        cheltuieli_diverse: cheltuieli,
        parcele,
        magazie_miscari: magazie,
        aplicari_tratament_produse: [{ id: 'ap1', aplicare_id: 'a1' }],
        aplicari_tratament: [{ id: 'a1', parcela_id: 'p1' }],
      }),
      2026,
    )
    const asteptat = profitPeParcele({
      recoltari: [recoltari[0]!],
      parcele,
      vanzari,
      cheltuieli,
      miscariMagazie: (await citesteMagazieSiIesiri(clientFals({ magazie_miscari: magazie }))).magazieMiscari,
      iesiri: [{ produs_id: 'pr1', cantitate: -2, data: '2026-05-01', parcela_id: 'p1' }],
      start: '2026-01-01',
      end: '2026-12-31',
    })
    expect(profit).toEqual(asteptat)
    // Vânzarea din decembrie 2025, încasată în 2026, intră la prețul mediu (ca în Rapoarte).
    expect(profit.pretMediuKg).toBe(20)
    const parcela = profitParcela(profit, 'p1')
    expect(parcela.rand).toMatchObject({ id: 'p1', kg: 100, venit: 2000, cules: 200 })
    expect(parcela.comune).toBe(asteptat.comune)
    expect(profitParcela(profit, 'altă').rand).toBeNull()
  })
})
