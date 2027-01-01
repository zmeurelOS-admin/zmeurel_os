import { describe, expect, it } from 'vitest'

import {
  aniiParcelei,
  cuComuneImpartite,
  ETICHETA_COMUNE,
  pretMediuIncasat,
  profitPeAni,
  profitPeParcele,
  REGULA_PROFIT_PARCELA,
  regulaProfit,
  textDiferentaIncasat,
  TITLU_PROFIT_PARCELA,
} from '@/lib/rapoarte/profit-parcela'

const START = '2026-06-01'
const END = '2026-08-31'

const parcele = [
  { id: 'm1', nume_parcela: 'Maravilla 1', nr_plante: 100 },
  { id: 'm2', nume_parcela: 'Maravilla 2', nr_plante: 50 },
  { id: 'gr', nume_parcela: 'Grădina', rol: 'personal' },
]

const rec = (id: string, parcela: string, kg: number, munca = 0, data = '2026-07-01') => ({ id, data, parcela_id: parcela, culegator_id: null, kg_cal1: kg, kg_cal2: 0, valoare_munca_lei: munca })

describe('profitul estimat pe parcelă (promptul 35, §8)', () => {
  it('textele: „estimat” în titlu și regula scrisă', () => {
    expect(TITLU_PROFIT_PARCELA.toLowerCase()).toContain('estimat')
    expect(REGULA_PROFIT_PARCELA).toContain('Comune, neîmpărțite pe parcele')
    expect(ETICHETA_COMUNE).toBe('Comune, neîmpărțite pe parcele')
  })

  it('prețul mediu: doar vânzările încasate în perioadă, la ziua încasării', () => {
    expect(
      pretMediuIncasat(
        [
          { id: 'a', data: '2026-07-01', client_id: null, cantitate_kg: 10, pret_lei_kg: 30, status_plata: 'platit', data_incasare: '2026-07-02' },
          { id: 'b', data: '2026-07-01', client_id: null, cantitate_kg: 10, pret_lei_kg: 20, status_plata: 'platit', data_incasare: '2026-07-03' },
          { id: 'c', data: '2026-07-01', client_id: null, cantitate_kg: 100, pret_lei_kg: 1, status_plata: 'neplatit', data_incasare: null },
          { id: 'd', data: '2026-05-01', client_id: null, cantitate_kg: 100, pret_lei_kg: 1, status_plata: 'platit', data_incasare: '2026-05-02' },
        ],
        START,
        END,
      ),
    ).toBe(25)
    expect(pretMediuIncasat([], START, END)).toBeNull()
  })

  it('venitul = kg × preț mediu; directele = cules + tratamente din Magazie; restul la „Comune”', () => {
    const rezultat = profitPeParcele({
      recoltari: [rec('r1', 'm1', 100, 200), rec('r2', 'm2', 40, 80), rec('r3', 'gr', 30, 0), rec('vechi', 'm1', 999, 0, '2026-05-01')],
      parcele,
      vanzari: [{ id: 'v', data: '2026-07-05', client_id: null, cantitate_kg: 10, pret_lei_kg: 20, status_plata: 'platit', data_incasare: '2026-07-05' }],
      cheltuieli: [
        { id: 'c1', data: '2026-07-10', categorie: 'Tratamente', suma_lei: 300 },
        { id: 'c2', data: '2026-07-11', categorie: 'Combustibil', suma_lei: 500 },
        { id: 'c0', data: '2026-01-11', categorie: 'Altele', suma_lei: 9999 },
      ],
      miscariMagazie: [
        { produs_id: 'p', tip: 'intrare', cantitate: 2, data: '2026-06-01', pret_total_lei: 100 },
        { produs_id: 'fara-pret', tip: 'intrare', cantitate: 2, data: '2026-06-01', pret_total_lei: null },
      ],
      iesiri: [
        { produs_id: 'p', cantitate: -0.5, data: '2026-07-02', parcela_id: 'm1' },
        { produs_id: 'p', cantitate: -0.2, data: '2026-07-02', parcela_id: 'm2' },
        { produs_id: 'fara-pret', cantitate: -1, data: '2026-07-02', parcela_id: 'm2' },
      ],
      start: START,
      end: END,
    })
    expect(rezultat.pretMediuKg).toBe(20)
    expect(rezultat.parcele.map((rand) => rand.id)).toEqual(['m1', 'm2'])
    const [m1, m2] = rezultat.parcele
    expect(m1).toMatchObject({ kg: 100, venit: 2000, cules: 200, tratamente: 25, directe: 225, rezultat: 1775 })
    expect(m2).toMatchObject({ kg: 40, venit: 800, cules: 80, tratamente: 10, directe: 90, rezultat: 710 })
    expect(rezultat.totalCheltuieli).toBe(800)
    expect(rezultat.comune).toBe(485)
    expect(rezultat.total).toBe(1775 + 710 - 485)
  })

  it('fără vânzări încasate: venitul și rezultatul lipsesc; comunele nu scad sub zero', () => {
    const rezultat = profitPeParcele({
      recoltari: [rec('r1', 'm1', 10, 500)],
      parcele,
      vanzari: [],
      cheltuieli: [{ id: 'c', data: '2026-07-01', categorie: 'x', suma_lei: 100 }],
      miscariMagazie: [],
      iesiri: [],
      start: START,
      end: END,
    })
    expect(rezultat.parcele[0]).toMatchObject({ venit: null, rezultat: null, directe: 500 })
    expect(rezultat.comune).toBe(0)
    expect(rezultat.total).toBeNull()
  })
})

/** Ferma din plan (§2.4), pe 2026, cu cifrele adunate pe parcelă. */
function fermaDinPlan(extra: Partial<Parameters<typeof profitPeParcele>[0]> = {}) {
  return profitPeParcele({
    recoltari: [rec('a', 'mar1', 1799.98, 8999.9), rec('b', 'deln', 368.65, 1843.25), rec('c', 'mar2', 304.8, 1524)],
    parcele: [
      { id: 'deln', nume_parcela: 'DELNIWA', nr_plante: 500, suprafata_m2: 650, an_plantare: 2024 },
      { id: 'mar1', nume_parcela: 'Maravilla 1', nr_plante: 500, suprafata_m2: 700, an_plantare: 2024 },
      { id: 'mar2', nume_parcela: 'Maravilla 2', nr_plante: 400, suprafata_m2: 560, an_plantare: 2025 },
      { id: 'mar3', nume_parcela: 'Maravilla 3', nr_plante: 500, suprafata_m2: 700, an_plantare: 2026 },
      { id: 'solar', nume_parcela: 'Solar', suprafata_m2: 84, rol: 'personal' },
    ],
    vanzari: [{ id: 'v', data: '2026-07-01', client_id: null, cantitate_kg: 2390.25, pret_lei_kg: 74252.5 / 2390.25, status_plata: 'platit', data_incasare: '2026-07-01' }],
    cheltuieli: [{ id: 'ch', data: '2026-07-01', categorie: 'x', suma_lei: 43811.28 }],
    miscariMagazie: [],
    iesiri: [],
    start: '2026-01-01',
    end: '2026-12-13',
    ...extra,
  })
}

describe('tabelul din plan, la ban (promptul 44, §2.4)', () => {
  it('preț mediu 31,06; venit, rezultat, comune și total', () => {
    const profit = fermaDinPlan()
    expect(profit.pretMediuKg).toBe(31.06)
    expect(profit.parcele.map((r) => [r.nume, r.venit, r.rezultat, r.kgPePlanta])).toEqual([
      ['Maravilla 1', 55907.38, 46907.48, 3.6],
      ['DELNIWA', 11450.27, 9607.02, 0.74],
      ['Maravilla 2', 9467.09, 7943.09, 0.76],
    ])
    expect(profit.comune).toBe(31444.13)
    expect(profit.total).toBe(33013.46)
    expect(textDiferentaIncasat(profit)).toContain('2.572,24 lei peste')
  })

  it('împărțirea după suprafață și plante: parcela plantată în an primește, suma e exactă, totalul neschimbat', () => {
    const profit = fermaDinPlan()
    for (const [dupa, asteptat] of [
      ['suprafata', { 'Maravilla 1': 38474.19, DELNIWA: 1776.1, 'Maravilla 2': 1196.46, 'Maravilla 3': -8433.29 }],
      ['plante', { 'Maravilla 1': 38632.71, DELNIWA: 1332.25, 'Maravilla 2': 1323.27, 'Maravilla 3': -8274.77 }],
    ] as const) {
      const impartit = cuComuneImpartite(profit, dupa)
      expect(impartit.impartit).toBe(true)
      expect(impartit.comune).toBe(0)
      expect(Object.fromEntries(impartit.parcele.map((r) => [r.nume, r.rezultat]))).toEqual(asteptat)
      expect(impartit.parcele.reduce((s, r) => s + Math.round(r.comunePartea * 100), 0)).toBe(3144413)
      expect(Math.round(impartit.parcele.reduce((s, r) => s + (r.rezultat ?? 0), 0) * 100) / 100).toBe(profit.total)
    }
    expect(cuComuneImpartite(profit, 'nu')).toMatchObject({ impartit: false, comune: 31444.13 })
  })

  it('parcela fără bază nu primește și e numită; fără nicio bază, rămâne neîmpărțit', () => {
    const profit = fermaDinPlan()
    const faraPlante = { ...profit, participante: profit.participante.map((p) => (p.id === 'mar1' ? { ...p, plante: null } : p)) }
    const impartit = cuComuneImpartite(faraPlante, 'plante')
    expect(impartit.faraBaza).toEqual(['Maravilla 1'])
    expect(impartit.parcele.find((r) => r.id === 'mar1')!.comunePartea).toBe(0)
    const niciuna = cuComuneImpartite({ ...profit, participante: profit.participante.map((p) => ({ ...p, plante: null })) }, 'plante')
    expect(niciuna).toMatchObject({ impartit: false, comune: 31444.13 })
  })

  it('parcela desființată în an rămâne participantă dacă are kg; una inactivă fără nimic, nu', () => {
    const parcele = [
      { id: 'd', nume_parcela: 'Desființată cu kg', suprafata_m2: 100, status_operational: 'desfiintat' },
      { id: 'g', nume_parcela: 'Desființată goală', suprafata_m2: 100, status_operational: 'desfiintat' },
      { id: 'n', nume_parcela: 'Anul viitor', suprafata_m2: 100, an_plantare: 2027 },
    ]
    const profit = fermaDinPlan({ parcele, recoltari: [rec('r', 'd', 10, 0)] })
    expect(profit.participante.map((p) => p.id)).toEqual(['d'])
  })
})

describe('cheltuiala și investiția cu parcelă', () => {
  it('cheltuiala cu parcelă intră la directe; totalul rămâne; manopera și Magazia nu se dublează', () => {
    const cheltuieli = [
      { id: 'ch', data: '2026-07-01', categorie: 'x', suma_lei: 43161.28 },
      { id: 'arat', data: '2026-11-30', categorie: 'Lucrări mecanizate', suma_lei: 650, parcela_id: 'deln' },
    ]
    const profit = fermaDinPlan({ cheltuieli })
    expect(profit.parcele.find((r) => r.id === 'deln')).toMatchObject({ alte: 650, rezultat: 8957.02 })
    expect(profit.comune).toBe(30794.13)
    expect(profit.total).toBe(33013.46)

    const dublate = fermaDinPlan({
      cheltuieli: [
        { id: 'manopera', data: '2026-07-01', categorie: 'Manoperă', suma_lei: 100, parcela_id: 'deln', descriere: '[AUTO_MANOPERA] Manoperă cules' },
        { id: 'magazie', data: '2026-07-01', categorie: 'Tratamente', suma_lei: 100, parcela_id: 'deln' },
        { id: 'personal', data: '2026-07-01', categorie: 'x', suma_lei: 100, parcela_id: 'solar' },
        { id: 'stearsa', data: '2026-07-01', categorie: 'x', suma_lei: 100, parcela_id: 'nu-exista' },
      ],
      cheltuieliMagazie: ['magazie'],
    })
    expect(dublate.parcele.every((r) => r.alte === 0)).toBe(true)
  })

  it('investiția cu parcelă apare separat și nu scade din rezultat', () => {
    const profit = fermaDinPlan({ investitii: [{ id: 'i', data: '2026-03-01', categorie: 'x', suma_lei: 3000, parcela_id: 'mar3' }] })
    expect(profit.parcele.find((r) => r.id === 'mar3')).toMatchObject({ investitii: 3000, directe: 0, rezultat: 0 })
    expect(profit.total).toBe(33013.46)
  })

  it('vânzarea la 0 lei nu scade prețul mediu', () => {
    expect(
      pretMediuIncasat(
        [
          { id: 'a', data: '2026-07-01', client_id: null, cantitate_kg: 10, pret_lei_kg: 30, status_plata: 'platit', data_incasare: '2026-07-01' },
          { id: 'b', data: '2026-07-01', client_id: null, cantitate_kg: 10, pret_lei_kg: 0, status_plata: 'platit', data_incasare: '2026-07-01' },
        ],
        START,
        END,
      ),
    ).toBe(30)
  })
})

describe('pe ani', () => {
  const ani = profitPeAni({
    recoltari: [rec('a', 'm1', 100, 0, '2025-07-01'), rec('b', 'm1', 112, 0, '2026-07-01'), rec('viitor', 'm1', 999, 0, '2026-12-30')],
    parcele,
    vanzari: [{ id: 'v', data: '2026-07-01', client_id: null, cantitate_kg: 1, pret_lei_kg: 20, status_plata: 'platit', data_incasare: '2026-07-01' }],
    cheltuieli: [{ id: 'c', data: '2024-05-01', categorie: 'x', suma_lei: 500 }],
    miscariMagazie: [],
    iesiri: [],
    azi: '2026-12-13',
    planteSezon: [{ parcela_id: 'm1', an: 2025, nr_plante_sezon: 50 }],
  })

  it('cel mai nou întâi; anul fără recoltări rămâne; anul fără vânzări n-are venit; viitorul nu intră', () => {
    expect(ani.map((item) => item.an)).toEqual([2026, 2025, 2024])
    expect(ani[0]!.profit.parcele[0]).toMatchObject({ kg: 112, venit: 2240, kgPePlanta: 1.12, planteDeAzi: true })
    expect(ani[1]!.profit.parcele[0]).toMatchObject({ venit: null, rezultat: null, kgPePlanta: 2, planteDeAzi: false })
    expect(ani[2]!.profit).toMatchObject({ parcele: [], comune: 500, total: null })
  })

  it('anii unei parcele, cu tendința față de anul dinainte', () => {
    expect(aniiParcelei(ani, 'm1').map((r) => [r.an, r.kg, r.tendinta])).toEqual([
      [2026, 112, 12],
      [2025, 100, null],
    ])
  })

  it('regula spune după ce s-au împărțit comunele', () => {
    expect(regulaProfit('nu')).toBe(REGULA_PROFIT_PARCELA)
    expect(regulaProfit('plante')).toContain('după numărul de plante')
    expect(regulaProfit('suprafata')).not.toContain('neîmpărțite')
  })
})

describe('fără comune de împărțit (promptul 55)', () => {
  const faraComune = { pretMediuKg: 20, incasatLei: 0, incasatKg: 0, parcele: [], participante: [], comune: 0, totalCheltuieli: 0, total: 0 }

  it('rândul comunelor dispare când alegi cum să le împarți, și rămâne la „Nu”', () => {
    expect(cuComuneImpartite(faraComune, 'suprafata')).toMatchObject({ impartit: true, comune: 0, parcele: [] })
    expect(cuComuneImpartite(faraComune, 'plante')).toMatchObject({ impartit: true, comune: 0 })
    expect(cuComuneImpartite(faraComune, 'nu')).toMatchObject({ impartit: false })
  })
})
