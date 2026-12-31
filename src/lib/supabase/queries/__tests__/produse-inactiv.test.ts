import { beforeEach, describe, expect, it, vi } from 'vitest'

const trimise: Array<Record<string, unknown>> = []
let existent: Record<string, unknown> | null = null
let raspunsuri: Array<{ data: unknown; error: unknown }> = []

vi.mock('@/lib/tenant/get-tenant', () => ({ getTenantId: async () => 'ferma-1' }))
vi.mock('@/lib/supabase/client', () => ({
  getSupabase: () => ({
    from: () => ({
      insert: (rand: Record<string, unknown>) => {
        trimise.push(rand)
        return { select: () => ({ single: async () => raspunsuri.shift() }) }
      },
      select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: existent, error: null }) }) }) }),
    }),
  }),
}))

import { createProdusSauInactiv } from '@/lib/supabase/queries/produse'
import { dataLaFinal } from '@/lib/format-ro'

const ACTE = { code: 'P0001', message: 'Completează documentele legale înainte de publicarea produselor.' }

describe('produs nou cât actele fermei lipsesc (promptul 53)', () => {
  beforeEach(() => {
    trimise.length = 0
  })

  it('se salvează inactiv, cu ce a scris omul', async () => {
    raspunsuri = [{ data: null, error: ACTE }, { data: { id: 'p1', status: 'inactiv' }, error: null }]
    await expect(createProdusSauInactiv({ nume: 'Gem', status: 'activ' })).resolves.toMatchObject({ status: 'inactiv' })
    expect(trimise.map((rand) => [rand.nume, rand.status])).toEqual([['Gem', 'activ'], ['Gem', 'inactiv']])
  })

  it('răspuns pierdut, apoi din nou: rândul cu id-ul formularului există deja, nu se dublează', async () => {
    raspunsuri = [{ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "produse_pkey"' } }]
    existent = { id: 'cheie', nume: 'Gem', status: 'inactiv' }
    await expect(createProdusSauInactiv({ id: 'cheie', nume: 'Gem' })).resolves.toEqual(existent)
    expect(trimise).toEqual([expect.objectContaining({ id: 'cheie' })])
    existent = null
  })

  it('altă eroare trece mai departe, fără a doua încercare', async () => {
    raspunsuri = [{ data: null, error: new Error('Failed to fetch') }]
    await expect(createProdusSauInactiv({ nume: 'Gem' })).rejects.toThrow('Failed to fetch')
    expect(trimise).toHaveLength(1)
  })
})

it('ziua la sfârșit de propoziție nu lasă două puncte', () => {
  expect(`Te întreb pe ${dataLaFinal('2026-12-31')}.`).toMatch(/dec\.$/)
  expect(`Te întreb pe ${dataLaFinal('2026-12-31')}.`).not.toMatch(/\.\.$/)
})
