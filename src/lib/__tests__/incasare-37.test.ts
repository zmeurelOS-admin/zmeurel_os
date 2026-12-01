import { describe, expect, it } from 'vitest'

import { parseSumaLei, restDupaPlata, valideazaIncasare } from '@/lib/incasari/incasare'

describe('„Încasează” (promptul 37, §5)', () => {
  it('citește suma: întreg, zecimale cu virgulă sau punct, cu mii', () => {
    expect(parseSumaLei('250')).toBe(250)
    expect(parseSumaLei('250,5')).toBe(250.5)
    expect(parseSumaLei('1.250,50')).toBe(1250.5)
    expect(parseSumaLei('1 250')).toBe(1250)
    expect(parseSumaLei('99.99')).toBe(99.99)
    expect(parseSumaLei('')).toBeNull()
    expect(parseSumaLei('abc')).toBeNull()
    expect(parseSumaLei('1,234')).toBeNull()
  })

  it('tot restul: completează; o parte: lasă restul', () => {
    expect(valideazaIncasare('900', 900)).toEqual({ ok: true, suma: 900, restDupa: 0, completeaza: true })
    expect(valideazaIncasare('250', 900)).toEqual({ ok: true, suma: 250, restDupa: 650, completeaza: false })
    expect(valideazaIncasare('0,10', 0.3)).toEqual({ ok: true, suma: 0.1, restDupa: 0.2, completeaza: false })
  })

  it('refuză: peste rest, zero, text, comandă încasată', () => {
    expect(valideazaIncasare('901', 900)).toMatchObject({ ok: false, mesaj: expect.stringMatching(/depășește restul/) })
    expect(valideazaIncasare('0', 900)).toMatchObject({ ok: false })
    expect(valideazaIncasare('x', 900)).toMatchObject({ ok: false })
    expect(valideazaIncasare('10', 0)).toMatchObject({ ok: false, mesaj: 'Comanda e încasată deja.' })
  })

  it('restul după plată (cel puțin 0, la bani)', () => {
    expect(restDupaPlata(900, 200, 300)).toBe(400)
    expect(restDupaPlata(900, 200, 700)).toBe(0)
    expect(restDupaPlata(900, 1200, 0)).toBe(0)
    expect(restDupaPlata(100.1, 0.05, 0.05)).toBe(100)
  })
})
