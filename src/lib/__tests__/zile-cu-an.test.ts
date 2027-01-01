import { describe, expect, it } from 'vitest'

import { comandaStatus } from '@/lib/comenzi/display'
import { relativeDayRo } from '@/lib/format-ro'
import { randuriJurnalParcela } from '@/lib/parcele/fisa-desktop'
import { ziRelativaCuAnRo } from '@/lib/tratamente/zile'

describe('anul pe zilele din alt an (promptul 55)', () => {
  const azi = '2027-01-15'

  it('comenzi și clienți: anul doar când nu e cel de azi', () => {
    expect(comandaStatus({ status: 'noua', data_livrare: '2026-10-06' }, azi).label).toMatch(/^Restantă · 6 oct\.? 2026$/)
    expect(comandaStatus({ status: 'noua', data_livrare: '2027-01-06' }, azi).label).toMatch(/^Restantă · 6 ian\.?$/)
    expect(relativeDayRo('2026-10-06', azi)).toContain('2026')
    expect(relativeDayRo('2027-01-06', azi)).not.toContain('2027')
  })

  it('jurnalul parcelei: „31.08.2026”; ieri peste an rămâne „Ieri”', () => {
    expect(ziRelativaCuAnRo('2026-08-31', azi)).toBe('Luni 31.08.2026')
    expect(ziRelativaCuAnRo('2027-01-04', azi)).toBe('Luni 4.01')
    expect(ziRelativaCuAnRo('2026-12-31', '2027-01-01')).toBe('Ieri')
    expect(randuriJurnalParcela([{ zi: '2026-08-31', intrari: [{ key: 'a', titlu: 't' }] }] as never, azi)[0].data).toBe('luni 31.08.2026')
  })
})
