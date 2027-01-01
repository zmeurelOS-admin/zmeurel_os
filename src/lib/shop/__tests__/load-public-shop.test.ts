/* @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { loadPublicShopCatalog } from '@/lib/shop/load-public-shop'

const stare = vi.hoisted(() => ({ acte: { data: true as unknown, error: null as unknown } }))
const PRODUS = { id: 'p', nume: 'Gem', status: 'activ' }

vi.mock('@/lib/supabase/admin', () => ({
  getSupabaseAdmin: () => ({
    rpc: async () => stare.acte,
    from: (tabel: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: { nume_ferma: 'Ferma X' }, error: null }),
        order: async () => ({ data: tabel === 'produse' ? [PRODUS] : [], error: null }),
      }
      return query
    },
  }),
}))

const TID = '990e8400-e29b-41d4-a716-446655440001'

describe('magazinul public al fermei cere Actele (promptul 54)', () => {
  beforeEach(() => {
    stare.acte = { data: true, error: null }
  })

  it('cu acte arată produsele active', async () => {
    expect(await loadPublicShopCatalog(TID)).toEqual({ farmName: 'Ferma X', products: [PRODUS] })
  })

  it.each([
    ['fără acte', { data: false, error: null }],
    ['când actele nu se pot verifica', { data: null, error: { message: 'boom' } }],
  ])('%s nu arată niciun produs', async (_ce, acte) => {
    stare.acte = acte
    expect(await loadPublicShopCatalog(TID)).toEqual({ farmName: 'Ferma X', products: [] })
  })
})
