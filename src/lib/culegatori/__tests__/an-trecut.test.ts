import { describe, expect, it } from 'vitest'

import { anulTrecut } from '@/lib/culegatori/view'
import { zileLista } from '@/lib/recoltari/tabel'
import type { Recoltare } from '@/lib/supabase/queries/recoltari'

const r = (data: string, kg: number, culegator = 'c1') =>
  ({ data, culegator_id: culegator, kg_cal1: kg, kg_cal2: 0, valoare_munca_lei: kg * 3 }) as unknown as Recoltare
const din2026 = [r('2026-07-01', 10), r('2026-07-02', 5), r('2026-07-02', 4, 'c2'), r('2025-07-01', 99)]

describe('anul trecut în ianuarie (promptul 55)', () => {
  it.each(['2027-01-01', '2027-01-15'])('fișa culegătorului: 2026 pe un rând (%s)', (azi) => {
    expect(anulTrecut(din2026, 'c1', azi)).toEqual({ an: 2026, kg: 15, lei: 45 })
    expect(anulTrecut(din2026, 'c3', azi)).toBeNull()
  })

  it('lista de zile arată 2026 cât 2027 e gol, cu azi sus și cifrele anului în curs pe zero', () => {
    const lista = zileLista(din2026, '2027-01-01', 2027)
    expect(lista.an).toBe(2026)
    expect(lista.zile.map((zi) => zi.zi)).toEqual(['2027-01-01', '2026-07-02', '2026-07-01'])
    expect(lista.anCurent).toEqual([])
  })

  it('după primul cules din an, doar anul în curs; pe 31 decembrie, anul lui', () => {
    expect(zileLista([...din2026, r('2027-01-05', 2)], '2027-01-15', 2027).zile.map((zi) => zi.zi)).toEqual(['2027-01-15', '2027-01-05'])
    expect(zileLista(din2026, '2026-12-31', 2026).an).toBe(2026)
  })
})
