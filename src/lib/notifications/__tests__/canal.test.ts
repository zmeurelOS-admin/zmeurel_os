import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { asculteazaNotificari } from '../canal'

type Canal = { nume: string; emite?: (p: { new: Record<string, unknown> }) => void; stare?: (s: string) => void }

const canale: Canal[] = []
const scoase: Canal[] = []

vi.mock('@/lib/supabase/client', () => ({
  getSupabase: () => ({
    channel: (nume: string) => {
      const canal: Canal = { nume }
      canale.push(canal)
      const lant = {
        on: (_tip: string, _filtru: unknown, emite: Canal['emite']) => {
          canal.emite = emite
          return lant
        },
        subscribe: (stare: Canal['stare']) => {
          canal.stare = stare
          return Object.assign(canal, lant)
        },
      }
      return lant
    },
    removeChannel: async (canal: Canal) => {
      scoase.push(canal)
    },
  }),
}))

function ascunde(ascuns: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => ascuns })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('canalul de notificări', () => {
  beforeEach(() => {
    canale.length = 0
    scoase.length = 0
    ascunde(false)
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('un singur canal pentru doi ascultători; amândoi primesc notificarea', () => {
    const a = vi.fn()
    const b = vi.fn()
    const opreste = [asculteazaNotificari('u1', { laNoua: a }), asculteazaNotificari('u1', { laNoua: b })]
    expect(canale).toHaveLength(1)
    canale[0].emite?.({ new: { id: 'n1' } })
    expect(a).toHaveBeenCalledWith({ id: 'n1' })
    expect(b).toHaveBeenCalledWith({ id: 'n1' })
    opreste[0]()
    expect(scoase).toHaveLength(0)
    opreste[1]()
    expect(scoase).toHaveLength(1)
  })

  it('se închide cât fila e ascunsă, se reia la revenire și cere recitirea o dată', () => {
    const laRevenire = vi.fn()
    const opreste = asculteazaNotificari('u1', { laRevenire })
    ascunde(true)
    expect(scoase).toHaveLength(1)
    expect(canale).toHaveLength(1)
    ascunde(false)
    expect(canale).toHaveLength(2)
    expect(laRevenire).not.toHaveBeenCalled()
    canale[1].stare?.('SUBSCRIBED')
    vi.advanceTimersByTime(10_000)
    expect(laRevenire).toHaveBeenCalledTimes(1)
    opreste()
  })

  it('dacă legătura nu se face, tot recitește', () => {
    const laRevenire = vi.fn()
    const opreste = asculteazaNotificari('u1', { laRevenire })
    ascunde(true)
    ascunde(false)
    vi.advanceTimersByTime(3000)
    expect(laRevenire).toHaveBeenCalledTimes(1)
    opreste()
  })
})
