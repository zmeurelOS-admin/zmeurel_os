import { describe, expect, it } from 'vitest'

import { poateIncasa } from '@/lib/vanzari/incasari'

/** Promptul 38, §H: „Încasează” la Comenzi și Vânzări doar la proprietar. */
describe('poateIncasa', () => {
  it('proprietarul (fără rol de membru) cu drept de scriere: da', () => {
    expect(poateIncasa(true, null)).toBe(true)
    expect(poateIncasa(true, undefined)).toBe(true)
  })

  it('operatorul: nu, nici cu „Scrie” pe modul', () => {
    expect(poateIncasa(true, 'operator')).toBe(false)
    expect(poateIncasa(false, 'operator')).toBe(false)
  })

  it('fără drept de scriere: nu', () => {
    expect(poateIncasa(false, null)).toBe(false)
  })
})
