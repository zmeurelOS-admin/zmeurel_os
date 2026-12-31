import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GET as acte } from '@/app/api/cron/farmer-legal-docs-check/route'
import { GET as rezumat } from '@/app/api/cron/farmer-weekly-summary/route'

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(async () => ({ data: [], error: null })),
  update: vi.fn(),
  docs: [] as unknown[],
  owner: vi.fn(async () => 'n'),
  admins: vi.fn(async () => undefined),
}))

vi.mock('@/lib/supabase/admin', () => ({
  getSupabaseAdmin: () => ({
    rpc: mocks.rpc,
    from: (table: string) =>
      table === 'farmer_legal_docs'
        ? { select: () => ({ eq: () => ({ not: () => ({ order: () => ({ range: async () => ({ data: mocks.docs, error: null }) }) }) }) }) }
        : {
            update: (values: unknown) => {
              mocks.update(table, values)
              return { eq: () => ({ eq: () => ({ select: async () => ({ data: [{ id: 'p' }], error: null }) }) }) }
            },
          },
  }),
}))
vi.mock('@/lib/notifications/create', () => ({
  NOTIFICATION_TYPES: { legal_docs_expiring: 'legal_docs_expiring', legal_docs_expired: 'legal_docs_expired' },
  createNotificationForTenantOwner: mocks.owner,
  createNotificationsForAssociationAdmins: mocks.admins,
}))

const cerere = () => new Request('http://localhost/api/cron/x', { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.docs = [{ tenant_id: 't', certificate_expiry: '2020-01-01', tenants: { nume_ferma: 'Ferma', owner_user_id: 'u' } }]
})
afterEach(() => vi.unstubAllEnvs())

describe('cronurile cu Asociația pe pauză (promptul 47)', () => {
  it('rezumatul săptămânal nu mai cheamă funcția SQL', async () => {
    vi.stubEnv('NEXT_PUBLIC_ASOCIATIE_ACTIVA', '')
    const raspuns = await rezumat(cerere())
    await expect(raspuns.json()).resolves.toMatchObject({ ok: true, oprit: 'asociatie', generated: 0 })
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it('actele: proprietarul e anunțat, fără delistare și fără administratorii asociației', async () => {
    vi.stubEnv('NEXT_PUBLIC_ASOCIATIE_ACTIVA', '')
    const raspuns = await acte(cerere())
    await expect(raspuns.json()).resolves.toMatchObject({ ok: true, expired: 1, unlistedProducts: 0 })
    expect(mocks.owner).toHaveBeenCalledTimes(1)
    expect(mocks.admins).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('pornită: ca înainte', async () => {
    vi.stubEnv('NEXT_PUBLIC_ASOCIATIE_ACTIVA', '1')
    await rezumat(cerere())
    const raspuns = await acte(cerere())
    expect(mocks.rpc).toHaveBeenCalledWith('generate_farmer_weekly_summary')
    await expect(raspuns.json()).resolves.toMatchObject({ unlistedProducts: 1 })
    expect(mocks.owner).toHaveBeenCalledTimes(1)
    expect(mocks.admins).toHaveBeenCalledTimes(1)
  })
})
