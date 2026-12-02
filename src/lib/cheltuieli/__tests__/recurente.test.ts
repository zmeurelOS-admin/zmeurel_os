import { describe, expect, it } from 'vitest'

import {
  cheieLuna,
  copiazaInainte,
  descriereScurta,
  imparteAnual,
  lunaRandului,
  luniDeGenerat,
  modificareRegula,
  normalizeazaLuni,
  rezumatRegula,
  stergereRegula,
  totalRegula,
  type RandRecurent,
  type RegulaRecurenta,
} from '@/lib/cheltuieli/recurente'

const ID = '2f1c9e7a-1b2c-4d3e-8f90-0000000000a0'
const COMBUSTIBIL = [700, 700, 700, 700, 700, 1500, 2500, 1500, 2500, 1500, 700, 700]

const regula = (valori: number[], extra: Partial<RegulaRecurenta> = {}): RegulaRecurenta => ({
  id: ID,
  categorie: 'Combustibil',
  descriere: 'Motorină livrări',
  furnizor: null,
  an: 2026,
  mod: 'lunar',
  valori_luni: valori,
  suma_anuala: null,
  ...extra,
})

/** Rândurile cum le-ar scrie aplicația pentru regula dată. */
const randuriDin = (r: RegulaRecurenta): RandRecurent[] =>
  luniDeGenerat(r).map((luna) => ({
    id: `rand-${luna.luna}`,
    client_sync_id: luna.client_sync_id,
    data: luna.data,
    categorie: luna.categorie,
    descriere: luna.descriere,
    furnizor: luna.furnizor,
    suma_lei: luna.suma_lei,
    regula_recurenta_id: r.id,
  }))

describe('cheltuieli recurente (promptul 38-financiar, §3)', () => {
  it('combustibilul pe luni: 12 cheltuieli, 14.400 lei, pe 1 ale lunii', () => {
    const luni = luniDeGenerat(regula(COMBUSTIBIL))
    expect(luni).toHaveLength(12)
    expect(totalRegula(COMBUSTIBIL)).toBe(14400)
    expect(luni[0]).toMatchObject({ luna: 1, data: '2026-01-01', suma_lei: 700, categorie: 'Combustibil', descriere: 'Motorină livrări' })
    expect(luni[6]).toMatchObject({ luna: 7, data: '2026-07-01', suma_lei: 2500 })
    expect(rezumatRegula(COMBUSTIBIL)).toEqual({ luni: 12, total: 14400 })
  })

  it('suma pe an se împarte cu totalul exact', () => {
    const valori = imparteAnual(1000)
    expect(valori.slice(0, 11).every((lei) => lei === 83.33)).toBe(true)
    expect(valori[11]).toBe(83.37)
    expect(totalRegula(valori)).toBe(1000)
    expect(totalRegula(imparteAnual(100))).toBe(100)
    expect(totalRegula(imparteAnual(0.05))).toBe(0.05)
  })

  it('luna 0 sau goală nu se generează', () => {
    const luni = luniDeGenerat(regula([0, 0, 300, 0, 0, 0, 0, 0, 0, 0, 0, 0]))
    expect(luni.map((luna) => luna.luna)).toEqual([3])
    expect(normalizeazaLuni([-5, 'x', null, 10.005])).toEqual([0, 0, 0, 10.01, 0, 0, 0, 0, 0, 0, 0, 0])
  })

  it('cheia lunii e aceeași la fiecare salvare și alta pe fiecare lună', () => {
    const chei = Array.from({ length: 12 }, (_, index) => cheieLuna(ID, index + 1))
    expect(new Set(chei).size).toBe(12)
    expect(cheieLuna(ID, 1)).toBe('2f1c9e7a-1b2c-4d3e-8f90-0000000000a1')
    expect(luniDeGenerat(regula(COMBUSTIBIL)).map((luna) => luna.client_sync_id)).toEqual(
      luniDeGenerat(regula(COMBUSTIBIL)).map((luna) => luna.client_sync_id),
    )
    expect(cheieLuna('2f1c9e7a-1b2c-4d3e-8f90-0000ffffffff', 1)).toBe('2f1c9e7a-1b2c-4d3e-8f90-000000000000')
    expect(lunaRandului(regula(COMBUSTIBIL), { client_sync_id: cheieLuna(ID, 9), data: '2026-12-31' })).toBe(9)
    expect(lunaRandului(regula(COMBUSTIBIL), { client_sync_id: null, data: '2026-04-01' })).toBe(4)
    expect(lunaRandului(regula(COMBUSTIBIL), { client_sync_id: null, data: '2025-04-01' })).toBeNull()
  })

  it('„La fel în lunile următoare”', () => {
    expect(copiazaInainte([700, 0, 0, 0, 0, 1500, 0, 0, 0, 0, 0, 0], 0)).toEqual(Array(12).fill(700))
    expect(copiazaInainte([700, 800, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5], 1)).toEqual([700, ...Array(11).fill(800)])
  })

  it('modificarea regulii nu atinge luna editată de mână', () => {
    const vechea = regula(Array(12).fill(700))
    const randuri = randuriDin(vechea)
    randuri[6] = { ...randuri[6], suma_lei: 2600 } // iulie, schimbată de mână
    randuri.splice(10, 1) // noiembrie, ștearsă de mână
    const noua = regula(COMBUSTIBIL)
    const plan = modificareRegula(vechea, noua, randuri)
    expect(plan.deMana).toEqual([7, 11])
    expect(plan.creeaza).toEqual([])
    expect(plan.sterge).toEqual([])
    expect(plan.actualizeaza.map((luna) => [luna.luna, luna.id, luna.suma_lei])).toEqual([
      [1, 'rand-1', 700],
      [2, 'rand-2', 700],
      [3, 'rand-3', 700],
      [4, 'rand-4', 700],
      [5, 'rand-5', 700],
      [6, 'rand-6', 1500],
      [8, 'rand-8', 1500],
      [9, 'rand-9', 2500],
      [10, 'rand-10', 1500],
      [12, 'rand-12', 700],
    ])
  })

  it('o lună trecută pe 0 se șterge, una nouă se creează; altă descriere = modificată de mână', () => {
    const vechea = regula([100, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    const randuri = randuriDin(vechea)
    randuri[1] = { ...randuri[1], descriere: 'Motorină + ulei' }
    const plan = modificareRegula(vechea, regula([0, 100, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0]), randuri)
    expect(plan.sterge).toEqual(['rand-1'])
    expect(plan.deMana).toEqual([2])
    expect(plan.creeaza.map((luna) => [luna.luna, luna.suma_lei, luna.client_sync_id])).toEqual([[3, 100, cheieLuna(ID, 3)]])
  })

  it('ștergerea regulii: pleacă doar lunile neatinse', () => {
    const r = regula(Array(12).fill(50))
    const randuri = randuriDin(r)
    randuri[0] = { ...randuri[0], suma_lei: 60 }
    randuri[1] = { ...randuri[1], data: '2026-02-15' }
    const rezultat = stergereRegula(r, randuri)
    expect(rezultat.raman).toBe(2)
    expect(rezultat.sterge).toHaveLength(10)
    expect(rezultat.sterge).not.toContain('rand-1')
    expect(rezultat.sterge).not.toContain('rand-2')
  })

  it('rezumatul din listă', () => {
    expect(descriereScurta(regula(Array(12).fill(700)))).toBe('aceeași sumă în 12 luni')
    expect(descriereScurta(regula(COMBUSTIBIL))).toBe('sume diferite în 12 luni')
    expect(descriereScurta(regula([], { mod: 'anual', suma_anuala: 1000 }))).toBe('pe an, împărțit pe 12 luni')
  })
})
