import { describe, expect, it } from 'vitest'

import { detaliuProfit, grilaParcela, randuriJurnalParcela, randuriLastari } from '../fisa-desktop'

const parcela = { nume_parcela: 'Maravilla', cultura: 'Zmeură', soi: 'Maravilla', nr_plante: 500, suprafata_m2: 700, tip_unitate: 'camp' }
const sezon = { kg: 820, kgPePlanta: 1.64, tratamente: 9, ultimaFertirigare: '2026-06-01' }
const baza = { parcela, stadiuText: 'An 2: Înflorit · An 1: Creștere lăstari', stadiuNotat: 'acum 4 zile', mod: null, modDisponibil: true, sezon, personala: false, azi: '2026-06-10' }

describe('fișa parcelei pe desktop (promptul 39, §1)', () => {
  it('grila: cultura, plantele, suprafața, stadiul pe lăstari, recolta; fără profit la operator', () => {
    const grila = grilaParcela(baza)
    const dupaCheie = Object.fromEntries(grila.map((e) => [e.cheie, e]))
    expect(dupaCheie.plante.valoare).toBe('500 plante · 700 m²')
    expect(dupaCheie.stadiu).toMatchObject({ valoare: `${baza.stadiuText} · acum 4 zile`, lat: 2 })
    expect(dupaCheie.tratamente.valoare).toBe('9 · ultima fertirigare luni 1.06')
    expect(dupaCheie.lastari.ascuns).toBe(true)
    expect(dupaCheie.kg).toMatchObject({ eticheta: 'Recoltat 2026', valoare: '820 kg' })
    expect(grila.some((e) => e.cheie === 'profit')).toBe(false)
  })

  it('profitul estimat la proprietar: rezultatul, cu detaliul în titlu; se calculează / nu se poate estima', () => {
    const profit = { rezultat: 12_300, kg: 820, venit: 16_400, cules: 3_280, tratamente: 820, comune: 5_000, an: 2026 }
    const element = grilaParcela({ ...baza, profit }).find((e) => e.cheie === 'profit')
    expect(element?.ton).toBe('succes')
    expect(element?.titlu).toBe(detaliuProfit(profit))
    expect(element?.titlu).toContain('nu sunt împărțite pe parcele')
    expect(grilaParcela({ ...baza, profit: null, profitSeIncarca: true }).find((e) => e.cheie === 'profit')?.valoare).toBe('se calculează…')
    expect(grilaParcela({ ...baza, profit: { ...profit, rezultat: null, venit: null } }).find((e) => e.cheie === 'profit')?.valoare).toBe('nu se poate estima')
  })

  it('cu estimarea și profitul, recolta pe plantă intră în celula recoltatului (grila rămâne pe trei rânduri)', () => {
    const profit = { rezultat: 100, kg: 820, venit: 200, cules: 50, tratamente: 50, comune: 0, an: 2026 }
    const estimare = { valoare: '~1.000 kg · cules 82 %' }
    const grila = grilaParcela({ ...baza, profit, estimare })
    expect(grila.some((e) => e.cheie === 'planta')).toBe(false)
    expect(grila.find((e) => e.cheie === 'kg')?.valoare).toBe('820 kg · 1,64 kg/plantă')
    // La operator (fără profit) celulele rămân separate.
    expect(grilaParcela({ ...baza, estimare }).some((e) => e.cheie === 'planta')).toBe(true)
  })

  it('stadiul pe lăstari doar la parcelele cu lăstari', () => {
    expect(randuriLastari([{ lastar: null, stadiu: 'inflorit', zi: '2026-06-01' }], 'Zmeură')).toEqual([])
    const randuri = randuriLastari(
      [
        { lastar: 'floricane', stadiu: 'inflorit', zi: '2026-06-01' },
        { lastar: 'primocane', stadiu: null, zi: null },
      ],
      'Zmeură',
    )
    expect(randuri.map((r) => r.lastar)).toEqual(['An 2', 'An 1'])
    expect(randuri[1]).toMatchObject({ stadiu: 'fără stadiu', din: '—' })
    expect(randuri[0].din).toBe('luni 1.06')
  })

  it('jurnalul pe rânduri, cu data pe fiecare', () => {
    const randuri = randuriJurnalParcela([
      {
        zi: '2026-06-03',
        intrari: [
          { key: 'r1', tip: 'recoltare', zi: '2026-06-03', titlu: 'Recoltare 40 kg', detaliu: null, moment: '2' },
          { key: 't1', tip: 'tratament', zi: '2026-06-03', titlu: 'Stropire', detaliu: 'Switch', moment: '1' },
        ],
      },
    ], '2026-11-26')
    expect(randuri).toEqual([
      { cheie: 'r1', data: 'miercuri 3.06', ce: 'Recoltare 40 kg', detalii: '—' },
      { cheie: 't1', data: 'miercuri 3.06', ce: 'Stropire', detalii: 'Switch' },
    ])
  })
})

describe('anul fără cifre pe parcelă (promptul 55)', () => {
  const profit = (extra: object) => grilaParcela({ ...baza, azi: '2027-01-15', profit: null, ...extra }).find((e) => e.cheie === 'profit')?.valoare

  it('fără rând în an: „încă nimic”; doar o citire picată spune că nu s-a calculat', () => {
    expect(profit({})).toBe('încă nimic în 2027')
    expect(profit({ profitEroare: true })).toBe('nu s-a putut calcula')
  })
})
