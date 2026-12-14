// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { diferentaFataDeTotal, preturiRanduri } from '../bani'
import { cantitateInStoc, unitatePentruProdusNou } from '../cantitati'
import {
  cantitateRand,
  cheieIntrare,
  cheltuialaDinPoza,
  cheltuieliDinRanduri,
  cuProdus,
  dataDocument,
  ordoneazaRanduri,
  problemeRand,
  produsNou,
  randuriDinFactura,
  sumaRandurilor,
  type ProdusFacturaDePotrivit,
} from '../randuri'
import type { FacturaCitita, RandFactura } from '../schema'

const rand = (peste: Partial<RandFactura> & { denumire: string }): RandFactura => ({
  cantitate: 1,
  unitate: 'buc',
  pret_unitar: null,
  valoare_fara_tva: null,
  valoare_tva: null,
  valoare_cu_tva: null,
  neclar: false,
  ...peste,
})

const factura = (randuri: RandFactura[], peste: Partial<FacturaCitita> = {}): FacturaCitita => ({
  fel: 'factura',
  furnizor: 'Agrosem',
  data: '2026-12-01',
  numar: 'AG 123',
  moneda: 'RON',
  randuri,
  total_fara_tva: null,
  total_tva: null,
  total: null,
  ...peste,
})

const PRODUSE: ProdusFacturaDePotrivit[] = [
  { id: 'switch', nume: 'Switch 62.5 WG', tip: 'fungicid', inMagazie: true, unitate: 'kg' },
  { id: 'kristalon', nume: 'Kristalon Galben', tip: 'ingrasamant', inMagazie: false },
  { id: 'roundup', nume: 'Roundup', tip: 'erbicid', inMagazie: false },
]

const CHEIE = '11111111-2222-4333-8444-555555555555'

describe('conversia unităților', () => {
  const baza = { denumire: 'Produs', unitateStoc: 'l' as const }

  it('3 bucăți de 1 L = 3 l; 2 baxuri de 5 × 1 L = 10 l', () => {
    expect(cantitateInStoc({ ...baza, denumire: 'Karate 1 L', cantitate: 3, unitate: 'buc' })).toEqual({ cantitate: 3 })
    expect(cantitateInStoc({ ...baza, denumire: 'Roundup 5 x 1 L', cantitate: 2, unitate: 'bax' })).toEqual({ cantitate: 10 })
  })

  it('ml → l și g → kg', () => {
    expect(cantitateInStoc({ ...baza, cantitate: 500, unitate: 'ml' })).toEqual({ cantitate: 0.5 })
    expect(cantitateInStoc({ ...baza, unitateStoc: 'kg', cantitate: 250, unitate: 'g' })).toEqual({ cantitate: 0.25 })
  })

  it('ce nu se poate socoti se cere', () => {
    expect(cantitateInStoc({ ...baza, unitateStoc: 'kg', cantitate: 3, unitate: 'buc' })).toEqual({ lipsa: 'marime' })
    expect(cantitateInStoc({ ...baza, unitateStoc: 'kg', cantitate: 3, unitate: 'buc', continut: 2.5 })).toEqual({ cantitate: 7.5 })
    expect(cantitateInStoc({ ...baza, cantitate: 3, unitate: 'kg' })).toEqual({ lipsa: 'unitate' })
    expect(cantitateInStoc({ ...baza, cantitate: null, unitate: 'l' })).toEqual({ lipsa: 'cantitate' })
  })

  it('unitatea unui produs nou vine din factură sau din mărime', () => {
    expect(unitatePentruProdusNou('Uree', 'kg')).toBe('kg')
    expect(unitatePentruProdusNou('Switch 100 g', 'buc')).toBe('kg')
    expect(unitatePentruProdusNou('Capcane galbene', 'buc')).toBe('buc')
  })
})

describe('prețul cu TVA', () => {
  it('ia valoarea cu TVA de pe rând când există', () => {
    expect(preturiRanduri(factura([rand({ denumire: 'a', valoare_cu_tva: 121 }), rand({ denumire: 'b', valoare_fara_tva: 100, valoare_tva: 11 })]))).toEqual([121, 111])
  })

  it('împarte TVA-ul proporțional când diferența până la total e exact TVA-ul, cu bănuții pe rândul cel mare', () => {
    const preturi = preturiRanduri(
      factura([rand({ denumire: 'a', valoare_fara_tva: 100.01 }), rand({ denumire: 'b', valoare_fara_tva: 33.33 }), rand({ denumire: 'c', valoare_fara_tva: 33.33 })], {
        total_fara_tva: 166.67,
        total_tva: 35,
        total: 201.67,
      }),
    )
    expect(preturi.reduce((s: number, v) => s + v!, 0)).toBeCloseTo(201.67, 2)
    expect(preturi[0]).toBeGreaterThan(preturi[1]!)
  })

  it('nu pune singură o diferență care nu e TVA', () => {
    const preturi = preturiRanduri(factura([rand({ denumire: 'a', valoare_fara_tva: 100 })], { total: 150, total_tva: 11 }))
    expect(preturi).toEqual([100])
    expect(diferentaFataDeTotal(150, 100)).toBe(50)
    expect(diferentaFataDeTotal(100.04, 100)).toBeNull()
    expect(diferentaFataDeTotal(null, 100)).toBeNull()
  })

  it('fără nicio valoare: cantitate × preț; altfel nimic', () => {
    expect(preturiRanduri(factura([rand({ denumire: 'a', cantitate: 3, pret_unitar: 10.5 }), rand({ denumire: 'b', cantitate: null })]))).toEqual([31.5, null])
  })
})

const exemplu = () =>
  randuriDinFactura(
    factura([
      rand({ denumire: 'Fungicid Switch 62,5 WG 1 kg', cantitate: 2, valoare_cu_tva: 600 }),
      rand({ denumire: 'Kristalon galben 25 kg', cantitate: 1, valoare_cu_tva: 250 }),
      rand({ denumire: 'Transport', cantitate: 1, valoare_cu_tva: 30 }),
      rand({ denumire: 'Reducere fidelitate', cantitate: 1, valoare_cu_tva: -20 }),
    ]),
    PRODUSE,
  )

describe('rândurile de verificat', () => {
  it('potrivește, convertește și pune categoria după produs', () => {
    const [switchRand, kristalon, transport, reducere] = exemplu()
    expect(switchRand).toMatchObject({ produs: { id: 'switch' }, unitate: 'kg', unitateFixa: true, categorie: 'Tratamente' })
    expect(cantitateRand(switchRand)).toEqual({ cantitate: 2 })
    expect(kristalon).toMatchObject({ produs: { id: 'kristalon' }, unitate: 'kg', unitateFixa: false, categorie: 'Îngrășăminte' })
    expect(cantitateRand(kristalon)).toEqual({ cantitate: 25 })
    expect(transport).toMatchObject({ doarCheltuiala: true, categorie: 'Altele', produs: null })
    expect(reducere).toMatchObject({ doarCheltuiala: true })
  })

  it('o cheltuială pe categorie, cu numărul facturii; reducerea scade', () => {
    const cheltuieli = cheltuieliDinRanduri(exemplu(), CHEIE, 'AG 123')
    expect(cheltuieli.map((c) => [c.categorie, c.suma])).toEqual([
      ['Tratamente', 600],
      ['Îngrășăminte', 250],
      ['Altele', 10],
    ])
    expect(cheltuieli[0].descriere).toBe('Factura AG 123: Switch 62.5 WG 2 kg')
    expect(sumaRandurilor(exemplu())).toBe(860)
  })

  it('o reducere singură în categoria ei scade din cea mai mare', () => {
    const randuri = exemplu().map((r) => (r.denumire === 'Transport' ? { ...r, scos: true } : r))
    expect(cheltuieliDinRanduri(randuri, CHEIE, null).map((c) => [c.categorie, c.suma])).toEqual([
      ['Tratamente', 580],
      ['Îngrășăminte', 250],
    ])
  })

  it('cheile nu se mută când un rând e scos și sunt aceleași la reîncercare', () => {
    const toate = cheltuieliDinRanduri(exemplu(), CHEIE, 'AG 123')
    const faraSwitch = cheltuieliDinRanduri(exemplu().map((r) => (r.poz === 0 ? { ...r, scos: true } : r)), CHEIE, 'AG 123')
    expect(faraSwitch.find((c) => c.categorie === 'Îngrășăminte')?.clientSyncId).toBe(toate.find((c) => c.categorie === 'Îngrășăminte')?.clientSyncId)
    expect(cheieIntrare(CHEIE, 1)).toBe(cheieIntrare(CHEIE, 1))
    const chei = [...exemplu().map((r) => cheieIntrare(CHEIE, r.poz)), ...toate.map((c) => c.clientSyncId)]
    expect(new Set(chei).size).toBe(chei.length)
  })

  it('ce lipsește: produsul, mărimea, prețul (doar cu bani), rândul greu de citit', () => {
    const [necunoscut] = randuriDinFactura(factura([rand({ denumire: 'Stimulator Xyz', neclar: true })]), PRODUSE)
    expect(problemeRand(necunoscut, { cuBani: true })).toEqual(['produs', 'pret', 'neclar'])
    expect(problemeRand(necunoscut, { cuBani: false })).toEqual(['produs', 'neclar'])
    const cuNou = cuProdus(necunoscut, produsNou(necunoscut.denumire), 'l')
    expect(problemeRand({ ...cuNou, verificat: true, pret: 10 }, { cuBani: true })).toEqual(['marime'])
    expect(problemeRand({ ...cuNou, verificat: true, pret: 10, continut: 0.5 }, { cuBani: true })).toEqual([])
    expect(problemeRand({ ...necunoscut, scos: true }, { cuBani: true })).toEqual([])
  })

  it('rândurile de completat stau primele', () => {
    const randuri = randuriDinFactura(factura([rand({ denumire: 'Switch 1 kg', valoare_cu_tva: 1 }), rand({ denumire: 'Ceva necunoscut', valoare_cu_tva: 1 })]), PRODUSE)
    expect(ordoneazaRanduri(randuri, { cuBani: true }).map((r) => r.poz)).toEqual([1, 0])
  })

  it('data din viitor sau stricată trebuie aleasă', () => {
    expect(dataDocument('2026-12-01', '2026-12-14')).toBe('2026-12-01')
    expect(dataDocument('2027-01-01', '2026-12-14')).toBeNull()
    expect(dataDocument('2026-02-31', '2026-12-14')).toBeNull()
    expect(dataDocument('1 dec', '2026-12-14')).toBeNull()
  })
})

describe('„Completează din poză”', () => {
  const bon = factura(
    [rand({ denumire: 'Motorină', valoare_cu_tva: 300 }), rand({ denumire: 'Switch 1 kg', valoare_cu_tva: 120 })],
    { fel: 'bon', furnizor: ' Petrom ', numar: ' 55 ', total: 420 },
  )

  it('ia totalul, categoria cu cei mai mulți bani și numără produsele de magazie', () => {
    expect(cheltuialaDinPoza(bon, PRODUSE, '2026-12-14')).toEqual({
      suma: 420,
      data: '2026-12-01',
      furnizor: 'Petrom',
      categorie: 'Combustibil',
      documentTip: 'bon',
      numar: '55',
      produseMagazie: 1,
      monedaStraina: null,
    })
  })

  it('în altă monedă nu completează suma', () => {
    expect(cheltuialaDinPoza({ ...bon, moneda: 'EUR' }, PRODUSE, '2026-12-14')).toMatchObject({ suma: null, monedaStraina: 'EUR' })
  })
})
