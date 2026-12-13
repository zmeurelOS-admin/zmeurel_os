import { afterEach, describe, expect, it, vi } from 'vitest'

import { asociatiaActiva } from '@/lib/asociatie/activa'
import { raspunsAsociatieOprita, cereAsociatiaActiva } from '@/lib/asociatie/garda'
import { getAssociationRole, requireAssociationAccess } from '@/lib/association/auth'
import { getAssociationRoleForUserId } from '@/lib/association/resolve-association-role-server'

const createClient = vi.fn(async () => {
  throw new Error('baza nu trebuie atinsă')
})
const getSupabaseAdmin = vi.fn(() => {
  throw new Error('baza nu trebuie atinsă')
})
vi.mock('@/lib/supabase/server', () => ({ createClient: () => createClient() }))
vi.mock('@/lib/supabase/admin', () => ({ getSupabaseAdmin: () => getSupabaseAdmin() }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('comutatorul Asociației', () => {
  it.each([undefined, '', '0', 'true', ' 1'])('oprit pentru %j', (valoare) => {
    vi.stubEnv('NEXT_PUBLIC_ASOCIATIE_ACTIVA', valoare)
    expect(asociatiaActiva()).toBe(false)
  })

  it('pornit doar pentru „1”', () => {
    vi.stubEnv('NEXT_PUBLIC_ASOCIATIE_ACTIVA', '1')
    expect(asociatiaActiva()).toBe(true)
    expect(raspunsAsociatieOprita()).toBeNull()
    expect(() => cereAsociatiaActiva()).not.toThrow()
  })
})

describe('Asociația oprită', () => {
  it('rutele primesc 404, paginile notFound, rolul e „niciunul”, fără nicio cerere la bază', async () => {
    vi.stubEnv('NEXT_PUBLIC_ASOCIATIE_ACTIVA', undefined)
    expect(raspunsAsociatieOprita()?.status).toBe(404)
    expect(() => cereAsociatiaActiva()).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/)
    await expect(getAssociationRole('u')).resolves.toBeNull()
    await expect(getAssociationRoleForUserId('u')).resolves.toBeNull()
    await expect(requireAssociationAccess()).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/)
    expect(createClient).not.toHaveBeenCalled()
    expect(getSupabaseAdmin).not.toHaveBeenCalled()
  })
})
