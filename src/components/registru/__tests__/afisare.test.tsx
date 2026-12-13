import { describe, expect, it } from 'vitest'

import { cate, legaturaRand, observatii, sumaRand } from '@/components/registru/afisare'
import { MARCAJ_MANOPERA } from '@/lib/manopera/zi'
import { perioadaDinAdresa, registru, registruPeLuna } from '@/lib/rapoarte/registru'
import { cheltuiala, date, vanzare } from '@/lib/rapoarte/registru/__tests__/date'
import { adresaDupaDeschidere } from '@/lib/ui/useDeschideDinUrl'

const reg = registru(
  date({
    vanzari: [vanzare({ id: 'v1' })],
    cheltuieli: [
      cheltuiala({ id: 'c1', metoda_plata: 'card' }),
      cheltuiala({ id: 'm1', descriere: `${MARCAJ_MANOPERA} Manoperă cules 12.06.2026 - 3 culegători, 45.50 kg total`, suma_lei: 136.5 }),
      cheltuiala({ id: 'e1', descriere: 'Estimare motorină', suma_lei: 70 }),
      cheltuiala({ id: 'f1', data: '2026-12-25', suma_lei: 30 }),
    ],
  }),
  2026,
  '2026-12-13',
)

describe('textele registrului', () => {
  it('suma și legătura spre modul', () => {
    expect(reg.randuri.map((rand) => [rand.sursa, sumaRand(rand), legaturaRand(rand).href])).toEqual([
      ['vanzare', { lei: 200, incasare: true }, '/vanzari?deschide=v1'],
      ['cheltuiala', { lei: 100, incasare: false }, '/cheltuieli?deschide=c1'],
      ['manopera', { lei: 136.5, incasare: false }, '/cheltuieli?deschide=m1'],
    ])
    expect(legaturaRand({ sursa: 'butasi', sursaId: 'b1' }).href).toBe('/vanzari-butasi?sezon=toate&id=b1')
    expect(legaturaRand({ sursa: 'investitie', sursaId: 'i1' }).href).toBe('/cheltuieli?fila=investitii&deschide=i1')
  })

  it('ce se spune sub tabel', () => {
    expect(observatii(reg)).toEqual([
      'Un rând de manoperă, 136,50 lei: calculate din recoltări, ca plăți în numerar în ziua culesului.',
      'Un rând cu punct: nu scrie cum s-a plătit, deci e socotit numerar.',
      '3 rânduri fără document.',
      'O estimare neinclusă, 70 lei.',
      'O operațiune cu dată viitoare (30 lei): intră la ziua lor.',
    ])
    expect(observatii(registruPeLuna(reg, '2026-07'))).toEqual([])
  })

  it('numărătoarea', () => {
    expect([1, 3, 20, 119].map((n) => cate(n, 'un rând', 'rânduri'))).toEqual(['un rând', '3 rânduri', '20 de rânduri', '119 rânduri'])
  })

  it('perioada din adresă', () => {
    const azi = '2026-12-13'
    expect(perioadaDinAdresa({ luna: null, an: null }, azi)).toEqual({ an: 2026, luna: '2026-12' })
    expect(perioadaDinAdresa({ luna: '2025-06', an: null }, azi)).toEqual({ an: 2025, luna: '2025-06' })
    expect(perioadaDinAdresa({ luna: null, an: '2025' }, azi)).toEqual({ an: 2025, luna: null })
    for (const stricat of [{ luna: '2027-01', an: null }, { luna: '2026-13', an: null }, { luna: null, an: '2030' }, { luna: 'x', an: 'y' }]) {
      expect(perioadaDinAdresa(stricat, azi)).toEqual({ an: 2026, luna: '2026-12' })
    }
  })

  it('adresa după deschidere: `?id=` pe desktop, curată pe telefon', () => {
    expect(adresaDupaDeschidere('/cheltuieli', 'fila=investitii&deschide=i1', true)).toBe('/cheltuieli?fila=investitii&id=i1')
    expect(adresaDupaDeschidere('/vanzari', 'deschide=v1', false)).toBe('/vanzari')
  })
})
