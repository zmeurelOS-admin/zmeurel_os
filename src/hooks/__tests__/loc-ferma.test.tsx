import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useLocFerma } from '@/hooks/useLocFerma'
import { faraLocZero } from '@/hooks/useMeteo'

const m = vi.hoisted(() => ({
  drepturi: { operator: false } as { operator: boolean },
  parcele: false,
  setari: null as { latitudine_default: number | null; longitudine_default: number | null } | null,
  areLoc: false,
  parceleCuLoc: [] as unknown[],
}))

vi.mock('@/components/app/DashboardAuthContext', () => ({ useDashboardAuth: () => ({ tenantId: 't1' }) }))
vi.mock('@/lib/farm-members/drepturi-sesiune', () => ({
  getDrepturiSesiune: async () => m.drepturi,
  citesteModulul: () => m.parcele,
}))
vi.mock('@/lib/supabase/client', () => ({
  getSupabase: () => ({
    rpc: async () => ({ data: [{ are_loc: m.areLoc }], error: null }),
    from: (tabel: string) => {
      const q: Record<string, unknown> = {}
      for (const metoda of ['select', 'eq', 'not', 'or']) q[metoda] = () => q
      q.maybeSingle = async () => ({ data: m.setari, error: null })
      q.limit = async () => ({ data: tabel === 'parcele' ? m.parceleCuLoc : [], error: null })
      return q
    },
  }),
}))

async function areLoc() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { result } = renderHook(() => useLocFerma(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  })
  await waitFor(() => expect(result.current.areLoc).not.toBeNull())
  return result.current.areLoc
}

beforeEach(() => Object.assign(m, { drepturi: { operator: false }, parcele: false, setari: null, areLoc: false, parceleCuLoc: [] }))

describe('are ferma un loc?', () => {
  it('proprietar fără setări și fără parcele cu loc: nu', async () => {
    m.setari = { latitudine_default: null, longitudine_default: null }
    expect(await areLoc()).toBe(false)
  })

  it('0, 0 în setări nu e un loc; o parcelă cu loc este', async () => {
    m.setari = { latitudine_default: 0, longitudine_default: 0 }
    expect(await areLoc()).toBe(false)
    m.parceleCuLoc = [{ id: 'p1' }]
    expect(await areLoc()).toBe(true)
  })

  it('operatorul fără Parcele nu poate ști, deci nu primește „fără loc” (hotărăște funcția de vreme)', async () => {
    m.drepturi = { operator: true }
    expect(await areLoc()).toBe(true)
  })

  it('operatorul cu Parcele, fără loc nicăieri: nu', async () => {
    m.drepturi = { operator: true }
    m.parcele = true
    expect(await areLoc()).toBe(false)
  })
})

describe('răspunsul de la 0, 0 al unei funcții vechi', () => {
  it('e „fără loc”; un răspuns fără coordonate rămâne', () => {
    expect(faraLocZero({ available: true, lat: 0, lon: 0 })).toEqual({ available: false, motiv: 'fara_loc' })
    expect(faraLocZero({ available: true }).available).toBe(true)
  })
})
