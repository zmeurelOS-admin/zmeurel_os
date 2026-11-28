import { describe, expect, it } from 'vitest'

import { randuriTabelRecoltari, totaluriRecoltari, zileRecoltare } from '@/lib/recoltari/tabel'
import type { Recoltare } from '@/lib/supabase/queries/recoltari'

const r = (id: string, data: string, extra: Partial<Recoltare> = {}): Recoltare => ({
  id,
  id_recoltare: id,
  data,
  parcela_id: 'p1',
  culegator_id: 'c1',
  kg_cal1: 10,
  kg_cal2: 2,
  pret_lei_pe_kg_snapshot: 3,
  valoare_munca_lei: 36,
  observatii: null,
  created_at: `${data}T18:00:00Z`,
  updated_at: `${data}T18:00:00Z`,
  tenant_id: 't',
  ...extra,
})

describe('recoltările pe desktop (promptul 36, §A5)', () => {
  const recoltari = [
    r('a', '2026-06-10'),
    r('b', '2026-06-10', { culegator_id: 'c2', kg_cal1: 5.5, kg_cal2: 0, valoare_munca_lei: 16.5, created_at: '2026-06-10T19:00:00Z' }),
    r('c', '2026-06-12', { culegator_id: null }),
    r('d', '2025-06-10'),
  ]

  it('zilele anului, de la cea mai nouă, cu kg, culegători și lei', () => {
    expect(zileRecoltare(recoltari, 2026)).toEqual([
      { zi: '2026-06-12', kg: 12, culegatori: 1, lei: 36 },
      { zi: '2026-06-10', kg: 17.5, culegatori: 2, lei: 52.5 },
    ])
  })

  it('tabelul: doar anul, cel mai nou sus, nume pentru parcelă și culegător, totaluri', () => {
    const randuri = randuriTabelRecoltari(recoltari, {
      an: 2026,
      numeParcele: new Map([['p1', 'Maravilla']]),
      numeCulegatori: new Map([
        ['c1', 'Ion'],
        ['c2', 'Maria'],
      ]),
    })
    expect(randuri.map((rand) => rand.id)).toEqual(['c', 'b', 'a'])
    expect(randuri[0]).toMatchObject({ parcela: 'Maravilla', culegator: 'Fără culegător', cal1: 10, cal2: 2, lei: 36 })
    expect(randuri[1]).toMatchObject({ culegator: 'Maria', cal1: 5.5, cal2: 0 })
    expect(totaluriRecoltari(randuri)).toEqual({ cal1: 25.5, cal2: 4, lei: 88.5 })
  })
})
