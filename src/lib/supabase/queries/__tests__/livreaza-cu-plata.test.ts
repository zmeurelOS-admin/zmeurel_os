/* @vitest-environment node */

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('@/lib/supabase/client', () => ({
  getSupabase: () => ({ rpc: mocks.rpc }),
}))

import { livreazaComandaCuPlata } from '@/lib/supabase/queries/comenzi'

const comanda = { id: 'c1', status: 'livrata', cantitate_kg: 4, pret_per_kg: 30, data_comanda: '2026-12-10' }
const intrare = { comandaId: 'c1', cantitateLivrataKg: 4, sumaPrimitaLei: 50, plataId: 'p-1', dataIso: '2026-12-11' }

describe('livreazaComandaCuPlata (promptul 39, §3)', () => {
  beforeEach(() => mocks.rpc.mockReset())

  it('cu migrarea: o singură cerere, cu cheia plății', async () => {
    mocks.rpc.mockResolvedValue({
      data: { delivered_order: comanda, vanzare: { id: 'v1', suma_incasata_partial_lei: 50 }, remaining_order: null, deducted_stock_kg: 0 },
      error: null,
    })
    const rezultat = await livreazaComandaCuPlata(intrare)
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.rpc).toHaveBeenCalledWith('livreaza_comanda_cu_plata', {
      p_comanda_id: 'c1',
      p_delivered_qty: 4,
      p_suma_primita_lei: 50,
      p_plata_id: 'p-1',
    })
    expect(rezultat.plataNotata).toBe(true)
    expect(rezultat.vanzare.id).toBe('v1')
  })

  it('fără migrare (PGRST202): livrarea neîncasată, apoi suma, cu aceeași cheie', async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === 'livreaza_comanda_cu_plata') return { data: null, error: { code: 'PGRST202', message: 'nu există' } }
      if (fn === 'set_comanda_delivered') return { data: { delivered_order: comanda, vanzare: { id: 'v1' }, remaining_order: null }, error: null }
      if (fn === 'adauga_plata_vanzare') return { data: { id: 'v1', suma_incasata_partial_lei: 50 }, error: null }
      return { data: null, error: { code: 'X', message: 'neașteptat' } }
    })
    const rezultat = await livreazaComandaCuPlata(intrare)
    expect(mocks.rpc.mock.calls.map((call) => call[0]).slice(0, 3)).toEqual(['livreaza_comanda_cu_plata', 'set_comanda_delivered', 'adauga_plata_vanzare'])
    expect(mocks.rpc.mock.calls).toHaveLength(3)
    expect(mocks.rpc.mock.calls[1][1]).toMatchObject({ p_status_plata: 'neplatit' })
    expect(mocks.rpc.mock.calls[2][1]).toMatchObject({ p_vanzare_id: 'v1', p_suma_lei: 50, p_plata_id: 'p-1', p_data: '2026-12-11' })
    expect(rezultat.plataNotata).toBe(true)
  })

  it('fără migrare (42883), suma refuzată: livrarea rămâne, operatorul nu e blocat', async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === 'livreaza_comanda_cu_plata') return { data: null, error: { code: '42883', message: 'nu există' } }
      if (fn === 'set_comanda_delivered') return { data: { delivered_order: comanda, vanzare: { id: 'v1' }, remaining_order: null }, error: null }
      return { data: null, error: { code: '42501', message: 'Doar proprietarul fermei încasează.', details: 'INCASARE_DOAR_PROPRIETAR' } }
    })
    const rezultat = await livreazaComandaCuPlata(intrare)
    expect(rezultat.deliveredOrder.id).toBe('c1')
    expect(rezultat.plataNotata).toBe(false)
  })

  it('altă eroare (stoc, drepturi): se aruncă, cu mesajul serverului', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: 'Comanda e deja livrată.', details: 'COMANDA_DEJA_LIVRATA' } })
    await expect(livreazaComandaCuPlata(intrare)).rejects.toThrow('Comanda e deja livrată.')
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
  })

  it('suma 0: refuzată înainte de cerere', async () => {
    await expect(livreazaComandaCuPlata({ ...intrare, sumaPrimitaLei: 0 })).rejects.toThrow()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
})
