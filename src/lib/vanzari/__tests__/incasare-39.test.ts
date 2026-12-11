import { describe, expect, it } from 'vitest'

import { actiuniComanda, type StareActiuniComanda } from '@/lib/comenzi/actiuni-fisa'
import { comandaAreBaniNotati } from '@/lib/comenzi/display'
import { poateIncasa, poateNotaPlataLaLivrare, poateRedeschide } from '@/lib/vanzari/incasari'

/** Promptul 39, §3: banii doar proprietarul; la livrare, cine livrează notează ce a primit. */
describe('regula încasării (promptul 39)', () => {
  it('după livrare încasează doar proprietarul', () => {
    expect(poateIncasa(true, null)).toBe(true)
    expect(poateIncasa(true, 'operator')).toBe(false)
    expect(poateIncasa(false, null)).toBe(false)
  })

  it('la livrare notează plata oricine livrează (cu „Scrie”)', () => {
    expect(poateNotaPlataLaLivrare(true)).toBe(true)
    expect(poateNotaPlataLaLivrare(false)).toBe(false)
  })

  it('„Redeschide” cu bani notați: doar proprietarul', () => {
    expect(poateRedeschide({ canWrite: true, memberRole: 'operator', areBaniNotati: true })).toBe(false)
    expect(poateRedeschide({ canWrite: true, memberRole: 'operator', areBaniNotati: false })).toBe(true)
    expect(poateRedeschide({ canWrite: true, memberRole: null, areBaniNotati: true })).toBe(true)
    expect(poateRedeschide({ canWrite: false, memberRole: null, areBaniNotati: false })).toBe(false)
  })
})

describe('comandaAreBaniNotati', () => {
  const vanzare = { data_incasare: null, cantitate_kg: 4, pret_lei_kg: 30, data: '2026-12-10' }
  it('încasată sau cu o parte primită = bani notați', () => {
    expect(comandaAreBaniNotati({ status: 'livrata', linked_vanzare: { ...vanzare, status_plata: 'platit', suma_incasata_partial_lei: null } })).toBe(true)
    expect(comandaAreBaniNotati({ status: 'livrata', linked_vanzare: { ...vanzare, status_plata: 'neplatit', suma_incasata_partial_lei: 50 } })).toBe(true)
  })
  it('neîncasată, fără avans, nelivrată sau fără vânzare = fără bani', () => {
    expect(comandaAreBaniNotati({ status: 'livrata', linked_vanzare: { ...vanzare, status_plata: 'neplatit', suma_incasata_partial_lei: 0 } })).toBe(false)
    expect(comandaAreBaniNotati({ status: 'livrata', linked_vanzare: null })).toBe(false)
    expect(comandaAreBaniNotati({ status: 'in_livrare', linked_vanzare: { ...vanzare, status_plata: 'platit', suma_incasata_partial_lei: null } })).toBe(false)
  })
})

describe('actiuniComanda: „Redeschide”', () => {
  const livrata: StareActiuniComanda = {
    status: 'livrata',
    canWrite: true,
    canDelete: false,
    hasPrioritara: true,
    areZi: true,
    incasata: true,
    areClientId: true,
    areNume: true,
    areTelefonComanda: false,
    areTelefon: false,
    areMesaj: false,
    poateIncasa: false,
  }
  it('operatorul nu vede „Redeschide” pe o comandă cu bani notați', () => {
    expect(actiuniComanda({ ...livrata, poateRedeschide: false })).not.toContain('redeschide')
  })
  it('fără regula dată (proprietar), „Redeschide” rămâne', () => {
    expect(actiuniComanda(livrata)).toContain('redeschide')
  })
})
