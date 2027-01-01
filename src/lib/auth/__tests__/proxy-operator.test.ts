import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Promptul 54, §3: ferma proprie se citește în paralel cu apartenența de operator.
type Member = { tenant_id: string; role: string; modules_access: unknown } | null

const state = {
  member: null as Member,
  memberError: null as { message: string } | null,
  propriu: async (): Promise<string | null> => 'tenant-propriu',
  complet: vi.fn(async (): Promise<string | null> => 'tenant-complet'),
}

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'user-1', email: 'ana@exemplu.ro' } }, error: null }) },
  }),
}))

vi.mock('@/lib/supabase/admin', () => ({
  getSupabaseAdmin: () => {
    const chain = {
      from: () => chain,
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({ data: state.member, error: state.memberError }),
    }
    return chain
  },
}))

vi.mock('@/lib/tenant/get-tenant', () => ({
  getNonOperatorTenantIdOrNull: () => state.propriu(),
  getTenantIdByUserIdOrNull: () => state.complet(),
}))

function forwarded(response: Response, name: string): string | null {
  const kept = (response.headers.get('x-middleware-override-headers') ?? '').split(',').map((item) => item.trim())
  if (!kept.includes(name)) return null
  return response.headers.get(`x-middleware-request-${name}`)
}

async function cere(path: string) {
  const { proxy } = await import('@/proxy')
  return proxy(new NextRequest(new URL(path, 'https://caietulfermei.ro'), { headers: { cookie: 'sb-test-auth-token=x' } }))
}

const OPERATOR: Member = { tenant_id: 'tenant-ferma', role: 'operator', modules_access: [{ module: 'comenzi', level: 'read' }] }

describe('proxy: ferma proprie citită în paralel cu apartenența de operator', () => {
  beforeEach(() => {
    state.member = null
    state.memberError = null
    state.propriu = async () => 'tenant-propriu'
    state.complet.mockClear()
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.test'
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon'
  })

  it('apartenența de operator câștigă, și când omul are ferma lui', async () => {
    state.member = OPERATOR
    const response = await cere('/comenzi')
    expect(forwarded(response, 'x-caiet-tenant-id')).toBe('tenant-ferma')
    expect(forwarded(response, 'x-caiet-member-role')).toBe('operator')
  })

  it('o eroare la ferma proprie nu trece operatorul fără antete și fără verificarea modulelor', async () => {
    state.member = OPERATOR
    state.propriu = async () => {
      throw new Error('tenants indisponibil')
    }
    const permis = await cere('/comenzi')
    expect(forwarded(permis, 'x-caiet-tenant-id')).toBe('tenant-ferma')
    expect(forwarded(permis, 'x-caiet-member-role')).toBe('operator')

    const interzis = await cere('/parcele')
    expect(interzis.status).toBe(307)
    expect(new URL(interzis.headers.get('location') ?? '').pathname).toBe('/comenzi')
  })

  it('dacă pică farm_members, rămâne drumul complet (care re-verifică operatorul)', async () => {
    state.memberError = { message: 'farm_members indisponibil' }
    const response = await cere('/dashboard')
    expect(state.complet).toHaveBeenCalledTimes(1)
    expect(forwarded(response, 'x-caiet-tenant-id')).toBe('tenant-complet')
  })

  it('fără apartenență, ferma proprie vine din citirea paralelă', async () => {
    const response = await cere('/dashboard')
    expect(state.complet).not.toHaveBeenCalled()
    expect(forwarded(response, 'x-caiet-tenant-id')).toBe('tenant-propriu')
  })
})
