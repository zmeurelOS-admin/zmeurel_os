import { describe, expect, it } from 'vitest'

import { starePerioada, type DatePerioada } from '@/lib/rapoarte/perioada-goala'

const gol: DatePerioada = { recoltari: [], vanzari: [], comenzi: [], cheltuieli: [], investitii: [], butasi: [] }
const din2026: DatePerioada = { ...gol, recoltari: [{ data: '2026-10-20' }], cheltuieli: [{ data: '2025-05-02' }] }
const an = (valoare: number) => ({ start: `${valoare}-01-01`, end: `${valoare}-12-31` })

describe('starePerioada', () => {
  it.each(['2027-01-01', '2027-01-15'])('anul nou gol, cu date din 2026 (%s)', (azi) => {
    expect(starePerioada(din2026, an(2027), azi)).toEqual({ goala: true, ultimulAn: 2026 })
  })

  it('pe 31 decembrie anul are încă datele lui', () => {
    expect(starePerioada(din2026, an(2026), '2026-12-31')).toEqual({ goala: false, ultimulAn: 2026 })
  })

  it('ferma fără nimic notat: niciun an cu date', () => {
    expect(starePerioada(gol, an(2027), '2027-01-01')).toEqual({ goala: true, ultimulAn: null })
  })

  it.each<[string, Partial<DatePerioada>]>([
    ['o recoltare', { recoltari: [{ data: '2027-01-05' }] }],
    ['o vânzare', { vanzari: [{ data: '2027-01-05' }] }],
    ['o comandă livrată', { comenzi: [{ status: 'livrata', data_livrare: '2027-01-05' }] }],
    ['o cheltuială', { cheltuieli: [{ data: '2027-01-05' }] }],
    ['o investiție', { investitii: [{ data: '2027-01-05' }] }],
    ['butași livrați', { butasi: [{ status: 'livrata', total_lei: 10, data_livrare_estimata: '2027-01-05', data_comanda: '2026-11-01' }] }],
  ])('doar %s: perioada nu e goală', (_, date) => {
    expect(starePerioada({ ...gol, ...date }, an(2027), '2027-01-15').goala).toBe(false)
  })

  it('comanda nelivrată și butașii nelivrați nu umplu perioada', () => {
    const date: DatePerioada = {
      ...din2026,
      comenzi: [{ status: 'noua', data_livrare: '2027-01-20' }],
      butasi: [{ status: 'noua', total_lei: 10, data_livrare_estimata: '2027-03-01', data_comanda: '2026-11-01' }],
    }
    expect(starePerioada(date, an(2027), '2027-01-15')).toEqual({ goala: true, ultimulAn: 2026 })
  })
})
