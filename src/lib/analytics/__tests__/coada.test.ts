import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = { userId: 'u1' as string | null }
const insert = vi.fn(async () => ({ error: null }))

vi.mock('@/lib/supabase/client', () => ({
  getSupabase: () => ({
    auth: {
      getSession: async () => ({
        data: { session: state.userId ? { access_token: `token-${state.userId}`, user: { id: state.userId } } : null },
      }),
    },
    from: () => ({ insert }),
  }),
}))
vi.mock('@/lib/tenant/get-tenant', () => ({ getTenantIdOrNull: async () => `ferma-${state.userId}` }))

const randuri = () => (insert.mock.calls[0] as unknown as [Record<string, unknown>[]])[0]
const ascunde = (ascuns: boolean) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (ascuns ? 'hidden' : 'visible') })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('coada statisticii', () => {
  let cerere: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-01T10:00:00Z'))
    state.userId = 'u1'
    insert.mockClear()
    cerere = vi.fn(async () => new Response(null, { status: 201 }))
    vi.stubGlobal('fetch', cerere)
    ascunde(false)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('pleacă grupat, după liniște, cu ora la care s-a produs fiecare', async () => {
    const { puneInCoada } = await import('../coada')
    puneInCoada({ event_name: 'a' })
    await vi.advanceTimersByTimeAsync(1000)
    puneInCoada({ event_name: 'b' })
    expect(insert).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2000)
    expect(insert).toHaveBeenCalledTimes(1)
    expect(randuri().map((r) => [r.event_name, r.created_at, r.user_id, r.tenant_id])).toEqual([
      ['a', '2027-01-01T10:00:00.000Z', 'u1', 'ferma-u1'],
      ['b', '2027-01-01T10:00:01.000Z', 'u1', 'ferma-u1'],
    ])
  })

  it('un eveniment al contului vechi nu pleacă pe contul nou', async () => {
    const { puneInCoada, golesteCoada } = await import('../coada')
    puneInCoada({ event_name: 'al-lui-u1' })
    await vi.advanceTimersByTimeAsync(0)
    state.userId = 'u2'
    puneInCoada({ event_name: 'al-lui-u2' })
    await golesteCoada()
    expect(randuri().map((r) => r.event_name)).toEqual(['al-lui-u2'])
    expect(cerere).not.toHaveBeenCalled()
  })

  it('la ascunderea paginii pleacă pe loc, cu keepalive și tokenul omului, și nu se mai trimite o dată', async () => {
    const { puneInCoada } = await import('../coada')
    puneInCoada({ event_name: 'a' })
    ascunde(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(cerere).toHaveBeenCalledTimes(1)
    const [adresa, optiuni] = cerere.mock.calls[0] as [string, RequestInit]
    expect(adresa).toContain('/rest/v1/analytics_events')
    expect(optiuni.keepalive).toBe(true)
    expect((optiuni.headers as Record<string, string>).Authorization).toBe('Bearer token-u1')
    await vi.advanceTimersByTimeAsync(20_000)
    expect(insert).not.toHaveBeenCalled()
  })

  it('fără sesiune, nu pleacă nimic', async () => {
    const { puneInCoada, golesteCoada } = await import('../coada')
    state.userId = null
    puneInCoada({ event_name: 'a' })
    await golesteCoada()
    expect(insert).not.toHaveBeenCalled()
  })
})
