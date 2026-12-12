/* @vitest-environment node */

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(), single: vi.fn() }))

vi.mock('@/lib/supabase/client', () => {
  const lant = { eq: () => lant, select: () => lant, single: mocks.single }
  return {
    getSupabase: () => ({
      rpc: mocks.rpc,
      from: () => ({
        update: (valori: unknown) => {
          mocks.update(valori)
          return lant
        },
      }),
    }),
  }
})
vi.mock('@/lib/tenant/get-tenant', () => ({ getTenantId: async () => 't1', getTenantIdOrNull: async () => 't1' }))

import { corecteazaPretVanzare } from '@/lib/supabase/queries/vanzari'

const lipsa = (code: string) => ({ data: null, error: { code, message: 'function not found' } })
const vanzare = (status: string) => ({ data: { id: 'v1', status_plata: status, pret_lei_kg: 30 }, error: null })

describe('corecteazaPretVanzare: „Ai primit banii?” (promptul 41, §1)', () => {
  beforeEach(() => {
    mocks.rpc.mockReset()
    mocks.update.mockReset()
    mocks.single.mockReset()
    mocks.single.mockResolvedValue({ data: { id: 'v1' }, error: null })
  })

  it.each([true, false])('cu migrarea: o singură cerere, cu p_primit = %s, fără altă scriere', async (primit) => {
    mocks.rpc.mockResolvedValue(vanzare(primit ? 'platit' : 'neplatit'))
    await corecteazaPretVanzare('v1', 30, primit, '2026-12-12')
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.rpc).toHaveBeenCalledWith('corecteaza_pret_vanzare', { p_vanzare_id: 'v1', p_pret: 30, p_primit: primit })
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('fără răspuns: apelul de azi, plata neatinsă', async () => {
    mocks.rpc.mockResolvedValue(vanzare('platit'))
    await corecteazaPretVanzare('v1', 30)
    expect(mocks.rpc).toHaveBeenCalledWith('corecteaza_pret_vanzare', { p_vanzare_id: 'v1', p_pret: 30 })
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it.each(['PGRST202', '42883'])('fără migrare (%s), „Nu”: apelul vechi, apoi neîncasat', async (cod) => {
    mocks.rpc.mockResolvedValueOnce(lipsa(cod)).mockResolvedValueOnce(vanzare('platit'))
    await corecteazaPretVanzare('v1', 30, false, '2026-12-12')
    expect(mocks.rpc).toHaveBeenLastCalledWith('corecteaza_pret_vanzare', { p_vanzare_id: 'v1', p_pret: 30 })
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ status_plata: 'restanta', data_incasare: null }))
  })

  it('fără migrare, „Da”: cea neîncasată trece la încasat azi, cea deja încasată rămâne cu ziua ei', async () => {
    mocks.rpc.mockResolvedValueOnce(lipsa('PGRST202')).mockResolvedValueOnce(vanzare('neplatit'))
    await corecteazaPretVanzare('v1', 30, true, '2026-12-12')
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ status_plata: 'platit', data_incasare: '2026-12-12' }))

    mocks.update.mockReset()
    mocks.rpc.mockResolvedValueOnce(lipsa('PGRST202')).mockResolvedValueOnce(vanzare('platit'))
    await corecteazaPretVanzare('v1', 30, true, '2026-12-12')
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('refuzul serverului nu cade pe apelul vechi', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Doar proprietarul fermei poate corecta prețul.' } })
    await expect(corecteazaPretVanzare('v1', 30, false)).rejects.toThrow(/proprietarul/)
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('prețul pus și plata nescrisă (doar fără migrare): mesajul spune ce s-a salvat', async () => {
    mocks.rpc.mockResolvedValueOnce(lipsa('PGRST202')).mockResolvedValueOnce(vanzare('platit'))
    mocks.single.mockResolvedValue({ data: null, error: { code: '500', message: 'x' } })
    await expect(corecteazaPretVanzare('v1', 30, false)).rejects.toThrow('Prețul s-a pus, dar plata nu s-a notat. Apasă încă o dată.')
  })
})
