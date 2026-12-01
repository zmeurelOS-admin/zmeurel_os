/* @vitest-environment node */

import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * „Încasează” la material săditor (promptul 37, §5): RPC-ul cu migrarea; fără ea, calea de rezervă scrie `avans_suma`
 * condiționat pe valoarea veche și, dacă nu s-a actualizat niciun rând, aruncă „Comanda s-a schimbat între timp”
 * fără să reîncerce.
 */

const mocks = vi.hoisted(() => ({
  areRpc: true,
  rpcCalls: [] as Array<Record<string, unknown>>,
  rpcError: null as { code?: string; message?: string } | null,
  /** Rândul din baza simulată (calea de rezervă). */
  avansInBaza: 0,
  updates: [] as Array<{ valori: Record<string, unknown>; filtre: Record<string, unknown> }>,
}))

vi.mock('@/lib/tenant/get-tenant', () => ({ getTenantId: async () => 'tenant-1' }))
vi.mock('@/lib/supabase/client', () => ({
  getSupabase: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      mocks.rpcCalls.push({ fn, ...args })
      if (!mocks.areRpc) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.adauga_plata_butasi' } }
      if (mocks.rpcError) return { data: null, error: mocks.rpcError }
      return { data: { id: args.p_comanda_id }, error: null }
    },
    from: (tabel: string) => {
      if (tabel !== 'vanzari_butasi') throw new Error(`tabel neașteptat ${tabel}`)
      return {
        update: (valori: Record<string, unknown>) => {
          const filtre: Record<string, unknown> = {}
          const lant = {
            eq: (coloana: string, valoare: unknown) => {
              filtre[coloana] = valoare
              return lant
            },
            select: async () => {
              mocks.updates.push({ valori, filtre })
              // Se actualizează doar dacă `avans_suma` din bază e cel văzut pe ecran.
              if (filtre.avans_suma !== mocks.avansInBaza) return { data: [], error: null }
              mocks.avansInBaza = Number(valori.avans_suma)
              return { data: [{ id: filtre.id }], error: null }
            },
          }
          return lant
        },
      }
    },
  }),
}))

import { ComandaSchimbataError, adaugaPlataButasi } from '@/lib/supabase/queries/vanzari-butasi'

const COMANDA = { id: 'c1', total_lei: 900, avans_suma: 200, status: 'livrata' as const }
const CHEIE = '33333333-3333-4333-8333-333333333333'

describe('adaugaPlataButasi', () => {
  beforeEach(() => {
    mocks.areRpc = true
    mocks.rpcCalls = []
    mocks.rpcError = null
    mocks.avansInBaza = 200
    mocks.updates = []
  })

  it('cu migrarea: RPC-ul, cu cheia plății, suma și data', async () => {
    await expect(adaugaPlataButasi({ comanda: COMANDA, sumaLei: 300, dataIso: '2026-12-01', plataId: CHEIE })).resolves.toEqual({ cuIstoric: true })
    expect(mocks.rpcCalls).toEqual([{ fn: 'adauga_plata_butasi', p_comanda_id: 'c1', p_suma_lei: 300, p_data: '2026-12-01', p_plata_id: CHEIE }])
    expect(mocks.updates).toHaveLength(0)
  })

  it('cu migrarea: eroarea RPC-ului (ex. peste rest) ajunge la ecran, fără calea de rezervă', async () => {
    mocks.rpcError = { code: 'P0001', message: 'Plata depășește restul de plată (rest 700.00 lei).' }
    await expect(adaugaPlataButasi({ comanda: COMANDA, sumaLei: 800, dataIso: '2026-12-01', plataId: CHEIE })).rejects.toThrow(/depășește restul/)
    expect(mocks.updates).toHaveLength(0)
  })

  it('fără migrare: scrie avans_suma = vechi + suma, condiționat pe avans_suma vechi', async () => {
    mocks.areRpc = false
    await expect(adaugaPlataButasi({ comanda: COMANDA, sumaLei: 300, dataIso: '2026-12-01', plataId: CHEIE })).resolves.toEqual({ cuIstoric: false })
    expect(mocks.updates).toEqual([
      { valori: { avans_suma: 500, avans_data: '2026-12-01' }, filtre: { id: 'c1', tenant_id: 'tenant-1', avans_suma: 200 } },
    ])
    expect(mocks.avansInBaza).toBe(500)
  })

  it('fără migrare: comanda schimbată între timp → „Comanda s-a schimbat între timp, reîncarcă”, o singură încercare', async () => {
    mocks.areRpc = false
    mocks.avansInBaza = 450 // altă fereastră a încasat deja 250 lei
    const promisiune = adaugaPlataButasi({ comanda: COMANDA, sumaLei: 300, dataIso: '2026-12-01', plataId: CHEIE })
    await expect(promisiune).rejects.toBeInstanceOf(ComandaSchimbataError)
    await expect(adaugaPlataButasi({ comanda: COMANDA, sumaLei: 300, dataIso: '2026-12-01', plataId: CHEIE })).rejects.toThrow('Comanda s-a schimbat între timp, reîncarcă.')
    // Câte o singură scriere pe apel: nu se reîncearcă singur.
    expect(mocks.updates).toHaveLength(2)
    expect(mocks.avansInBaza).toBe(450)
  })

  it('fără migrare: suma peste rest și comanda anulată nu se scriu', async () => {
    mocks.areRpc = false
    await expect(adaugaPlataButasi({ comanda: COMANDA, sumaLei: 701, dataIso: '2026-12-01', plataId: CHEIE })).rejects.toThrow(/depășește restul/)
    await expect(adaugaPlataButasi({ comanda: { ...COMANDA, status: 'anulata' as never }, sumaLei: 10, dataIso: '2026-12-01', plataId: CHEIE })).rejects.toThrow(/anulată/)
    expect(mocks.updates).toHaveLength(0)
  })

  it('suma 0 sau negativă nu pleacă deloc', async () => {
    await expect(adaugaPlataButasi({ comanda: COMANDA, sumaLei: 0, dataIso: '2026-12-01', plataId: CHEIE })).rejects.toThrow(/mai mare decât 0/)
    expect(mocks.rpcCalls).toHaveLength(0)
  })
})
