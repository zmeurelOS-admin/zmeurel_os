import { describe, expect, it } from 'vitest'

import {
  MESAJ_TARIF_TEXT,
  MESAJ_TARIF_ZERO,
  areTarif,
  eroareTarif,
  intrebareTarifVechi,
  poateAplicaTarifVechi,
  poatePuneTarif,
  recoltariFaraTarif,
  tarifValid,
} from '@/lib/culegatori/tarif'

describe('tariful culegătorului (promptul 38-financiar, §2)', () => {
  it('e bun doar mai mare ca 0', () => {
    expect(tarifValid(2.5)).toBe(true)
    expect(tarifValid(0)).toBe(false)
    expect(tarifValid(-1)).toBe(false)
    expect(tarifValid(null)).toBe(false)
    expect(tarifValid(Number.NaN)).toBe(false)
  })

  it('mesajul de sub câmp', () => {
    expect(eroareTarif('', null)).toBeUndefined()
    expect(eroareTarif('abc', null)).toBe(MESAJ_TARIF_TEXT)
    expect(eroareTarif('0', 0)).toBe(MESAJ_TARIF_ZERO)
    expect(eroareTarif('-2', -2)).toBe(MESAJ_TARIF_ZERO)
    expect(eroareTarif('2,5', 2.5)).toBeUndefined()
  })

  it('culegătorul cu tarif 0 sau gol nu are tarif', () => {
    expect(areTarif({ tarif_lei_kg: 5 })).toBe(true)
    expect(areTarif({ tarif_lei_kg: 0 })).toBe(false)
    expect(areTarif({ tarif_lei_kg: null })).toBe(false)
    expect(areTarif(null)).toBe(false)
  })

  it('numără doar recoltările culegătorului cu tarif 0 sau fără tarif', () => {
    const recoltari = [
      { culegator_id: 'a', kg_cal1: 10, kg_cal2: 2, pret_lei_pe_kg_snapshot: 0 },
      { culegator_id: 'a', kg_cal1: 5.5, kg_cal2: null, pret_lei_pe_kg_snapshot: null },
      { culegator_id: 'a', kg_cal1: 100, kg_cal2: 0, pret_lei_pe_kg_snapshot: 5 },
      { culegator_id: 'b', kg_cal1: 40, kg_cal2: 0, pret_lei_pe_kg_snapshot: 0 },
    ]
    expect(recoltariFaraTarif(recoltari, 'a')).toEqual({ numar: 2, kg: 17.5 })
    expect(recoltariFaraTarif(recoltari, 'c')).toEqual({ numar: 0, kg: 0 })
  })

  it('întrebarea de după tarif: nimic fără recoltări vechi, altfel kg × tarif', () => {
    expect(intrebareTarifVechi({ numar: 0, kg: 0 }, 5)).toBeNull()
    expect(intrebareTarifVechi({ numar: 3, kg: 10 }, 0)).toBeNull()
    const intrebare = intrebareTarifVechi({ numar: 47, kg: 691.91 }, 5)
    expect(intrebare?.lei).toBe(3459.55)
    expect(intrebare?.titlu).toBe('Aplic tariful nou și la cele 47 recoltări vechi cu tarif 0?')
    expect(intrebare?.detaliu).toMatch(/^691,91 kg · \+3\.459,55 lei la manoperă$/)
    expect(intrebareTarifVechi({ numar: 1, kg: 4 }, 2.5)?.titlu).toBe(
      'Aplic tariful nou și la recoltarea veche cu tarif 0?',
    )
  })
})

describe('cine schimbă tarifele (promptul 40)', () => {
  it('tariful pe recoltările vechi îl aplică doar proprietarul', () => {
    expect(poateAplicaTarifVechi(null)).toBe(true)
    expect(poateAplicaTarifVechi(undefined)).toBe(true)
    expect(poateAplicaTarifVechi('operator')).toBe(false)
  })

  it('„Ce tarif are X?” rămâne și la operatorul cu „Scrie” pe Culegători', () => {
    expect(poatePuneTarif(null, [])).toBe(true)
    expect(poatePuneTarif('operator', [{ module: 'recoltari', level: 'write' }, { module: 'culegatori', level: 'write' }])).toBe(true)
    expect(poatePuneTarif('operator', [{ module: 'recoltari', level: 'write' }])).toBe(false)
    expect(poatePuneTarif('operator', [{ module: 'culegatori', level: 'read' }])).toBe(false)
  })
})
