import { describe, expect, it } from 'vitest'

import { saptamaniPentruGrafic } from '../saptamani'

const verificare = (data: string) => ({ data, capturi: 4 })

describe('săptămânile de pe grafic', () => {
  it('cu verificări recente: ultimele săptămâni, până azi', () => {
    const saptamani = saptamaniPentruGrafic([verificare('2026-10-18'), verificare('2026-12-28')], '2027-01-05', 10)
    expect(saptamani).toHaveLength(10)
    expect(saptamani.at(-1)!.start).toBe('2027-01-04')
  })

  it('capcane neverificate de luni de zile: până la ultima verificare, nu un grafic gol', () => {
    const saptamani = saptamaniPentruGrafic([verificare('2026-10-11'), verificare('2026-10-18')], '2027-01-15', 10)
    expect(saptamani.map((s) => s.capturi)).toEqual([4, 4])
  })
})
