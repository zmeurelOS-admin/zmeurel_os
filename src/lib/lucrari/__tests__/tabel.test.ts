import { describe, expect, it } from 'vitest'

import type { RandLucrare } from '@/lib/lucrari/jurnal'
import { randuriTabelLucrari, stareLucrare } from '@/lib/lucrari/tabel'

const rand = (key: string, extra: Partial<RandLucrare> = {}): RandLucrare => ({
  key,
  stare: 'facuta',
  tip: 'taiere',
  tipOriginal: null,
  ceAiFacut: null,
  zi: '2026-06-01',
  parcelaIds: ['p1', 'p2'],
  cine: 'Proprietarul',
  nota: null,
  randuri: [],
  lotId: null,
  createdAt: '2026-06-01T08:00:00Z',
  ...extra,
})

describe('tabelul lucrărilor (promptul 36, §A5)', () => {
  const nume = new Map([
    ['p1', 'Maravilla 1'],
    ['p2', 'Delniwa'],
  ])

  it('toate parcelele, titlul ca în listă, „Tu” pentru proprietar', () => {
    const [r] = randuriTabelLucrari([rand('a')], nume, { azi: '2026-06-10', vedeProprietarul: true })
    expect(r).toMatchObject({ id: 'a', zi: '2026-06-01', parcele: 'Maravilla 1, Delniwa', cine: 'Tu', stare: 'Făcută' })
    expect(r?.ce.length).toBeGreaterThan(0)
  })

  it('operatorul vede „Proprietarul”, nu „Tu”; „Altele: X” are titlul X', () => {
    const [r] = randuriTabelLucrari([rand('a', { ceAiFacut: 'Plasă de umbrire' })], nume, { azi: null, vedeProprietarul: false })
    expect(r).toMatchObject({ cine: 'Proprietarul', ce: 'Plasă de umbrire' })
  })

  it('starea: făcută, planificată, întârziată (ziua trecută)', () => {
    expect(stareLucrare({ stare: 'facuta', zi: '2026-01-01' }, '2026-06-10')).toBe('Făcută')
    expect(stareLucrare({ stare: 'planificata', zi: '2026-06-12' }, '2026-06-10')).toBe('Planificată')
    expect(stareLucrare({ stare: 'planificata', zi: '2026-06-09' }, '2026-06-10')).toBe('Întârziată')
    expect(stareLucrare({ stare: 'planificata', zi: null }, '2026-06-10')).toBe('Planificată')
  })
})
