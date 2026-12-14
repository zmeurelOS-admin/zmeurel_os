/* @vitest-environment node */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createChatPostHandler } from '@/app/api/chat/chat-post-handler'
import { createFacturaHandler, type FacturaDeps } from '@/app/api/factura-din-poza/factura-handler'
import { createParseOrderHandler } from '@/app/api/parse-order/parse-order-handler'
import { createPasteToCheltuieliHandler } from '@/app/api/paste-to-cheltuieli/paste-to-cheltuieli-handler'
import { createPasteToInvestitiiHandler } from '@/app/api/paste-to-investitii/paste-to-investitii-handler'
import { createPasteToRecoltariHandler } from '@/app/api/paste-to-recoltari/paste-to-recoltari-handler'
import { createPropuneriHandler, type PropuneriDeps } from '@/app/api/propuneri/propuneri-handler'
import { createSameOriginRequest } from '@/test/helpers/api-origin-request'

import { FERME_AI, fermaArePermisAI } from '../ferme-permise'

const pagina = vi.hoisted(() => ({ ferma: null as string | null }))

vi.mock('next/headers', () => ({ headers: async () => ({ get: () => pagina.ferma }) }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('404')
  },
}))
vi.mock('@/components/propuneri/PropuneriClient', () => ({ PropuneriClient: () => null }))

/** Valorile de aici nu ating nicio bază: Supabase și modelul sunt dubluri. */
const PERMISA = FERME_AI[0]
const ALTA = '00000000-0000-4000-8000-000000000001'

/** Un lanț de interogare care acceptă orice metodă: `maybeSingle` dă rândul, `await` dă o listă goală. */
function lant(rand: unknown) {
  const q: unknown = new Proxy(
    {},
    {
      get: (_tinta, prop) => {
        if (prop === 'then') return (gata: (v: unknown) => void) => gata({ data: [], error: null })
        if (prop === 'maybeSingle' || prop === 'single') return async () => ({ data: rand, error: null })
        return () => q
      },
    },
  )
  return q
}

function sesiune(ferma: string, operator = false) {
  const rpc = vi.fn(async (nume: string) => ({
    data: nume.startsWith('check_and') ? { allowed: true, count: 1, limit: 20 } : null,
    error: null,
  }))
  const membru = operator
    ? {
        tenant_id: ferma,
        role: 'operator',
        is_active: true,
        modules_access: ['recoltari', 'cheltuieli', 'investitii', 'comenzi'].map((module) => ({ module, level: 'write' })),
      }
    : null
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: 'u1', email: 'om@exemplu.ro' } }, error: null }) },
    rpc,
    from: (tabel: string) => lant(tabel === 'farm_members' ? membru : tabel === 'tenants' && !operator ? { id: ferma } : null),
  }
  return { rpc, createClient: (async () => client) as never }
}

type Ruta = (ferma: string, operator: boolean) => { cere: () => Promise<Response>; model: ReturnType<typeof vi.fn>; rpc: ReturnType<typeof vi.fn> }

const actor = (ferma: string, operator: boolean) => ({
  userId: 'u1',
  email: null,
  tenantId: ferma,
  isOwner: !operator,
  access: operator ? [{ module: 'tratamente' as const, level: 'write' as const }] : [],
})

function paste(creeaza: (deps: never) => (request: Request) => Promise<Response>, cale: string): Ruta {
  return (ferma, operator) => {
    const { rpc, createClient } = sesiune(ferma, operator)
    const model = vi.fn(async () => ({ text: '{}' }))
    const handler = creeaza({ createClient, getSupabaseAdmin: () => ({ from: () => lant(null) }), invokeAnthropic: model } as never)
    return { cere: () => handler(createSameOriginRequest(cale, { method: 'POST', json: { text: 'am dat 200 lei pe motorină' } })), model, rpc }
  }
}

const RUTE: Array<[string, Ruta]> = [
  [
    '/api/factura-din-poza',
    (ferma, operator) => {
      const { rpc, createClient } = sesiune(ferma, operator)
      const model = vi.fn(async () => ({ ok: false, motiv: 'eroare' }))
      const handler = createFacturaHandler({ createClient, resolveActor: async () => actor(ferma, operator), genereaza: model as unknown as FacturaDeps['genereaza'] })
      const cere = () => {
        const form = new FormData()
        form.set('poza', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), 'poza.jpg')
        return handler(new Request('http://localhost/api/factura-din-poza', { method: 'POST', body: form, headers: { origin: 'http://localhost' } }))
      }
      return { cere, model, rpc }
    },
  ],
  [
    '/api/propuneri',
    (ferma, operator) => {
      const { rpc, createClient } = sesiune(ferma, operator)
      const model = vi.fn(async () => ({ ok: true, date: { propuneri: [] }, model: 'm' }))
      const handler = createPropuneriHandler({ createClient, resolveActor: async () => actor(ferma, operator), genereaza: model as unknown as PropuneriDeps['genereaza'], azi: () => '2026-12-14' })
      const cere = () =>
        handler(new Request('http://localhost/api/propuneri', { method: 'POST', body: JSON.stringify({ fraza: 'am dat 200 lei pe motorină' }), headers: { origin: 'http://localhost', 'content-type': 'application/json' } }))
      return { cere, model, rpc }
    },
  ],
  ['/api/parse-order', paste(createParseOrderHandler as never, '/api/parse-order')],
  ['/api/paste-to-cheltuieli', paste(createPasteToCheltuieliHandler as never, '/api/paste-to-cheltuieli')],
  ['/api/paste-to-investitii', paste(createPasteToInvestitiiHandler as never, '/api/paste-to-investitii')],
  ['/api/paste-to-recoltari', paste(createPasteToRecoltariHandler as never, '/api/paste-to-recoltari')],
  [
    '/api/chat',
    (ferma, operator) => {
      const { rpc, createClient } = sesiune(ferma, operator)
      const model = vi.fn(async () => ({ text: 'Salut!', object: {} }))
      const handler = createChatPostHandler({ createClient, getTenantIdOrNull: async () => ferma, generateText: model as never, generateObject: model as never })
      const cere = () => handler(createSameOriginRequest('/api/chat', { method: 'POST', json: { message: 'Salut', pathname: '/dashboard' } }))
      return { cere, model, rpc }
    },
  ],
]

beforeEach(() => {
  vi.stubEnv('AI_FERMA_SIMULATA', '')
  vi.stubEnv('ANTHROPIC_API_KEY', 'test-key')
  vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', 'test-key')
  vi.stubEnv('AI_PARSE_ORDER_ALLOWED_OWNER_EMAIL', '')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('AI doar pentru fermele din FERME_AI', () => {
  it('lista și regula', () => {
    expect(FERME_AI).toEqual(['99485d6b-f186-49db-a379-bb9a12d34968'])
    expect(fermaArePermisAI(PERMISA)).toBe(true)
    for (const altceva of [ALTA, '', null, undefined]) expect(fermaArePermisAI(altceva)).toBe(false)
  })

  it('simularea pentru smoke merge doar local, niciodată pe Vercel', () => {
    vi.stubEnv('AI_FERMA_SIMULATA', '1')
    vi.stubEnv('VERCEL', '')
    expect(fermaArePermisAI(ALTA)).toBe(true)
    expect(fermaArePermisAI(null)).toBe(false)
    vi.stubEnv('VERCEL', '1')
    expect(fermaArePermisAI(ALTA)).toBe(false)
  })

  for (const [nume, ruta] of RUTE) {
    for (const operator of [false, true]) {
      const cine = operator ? 'operator' : 'proprietar'

      it(`${nume}, ${cine} la o fermă nepermisă: 403 AI_NEPERMIS, fără limită și fără model`, async () => {
        const { cere, model, rpc } = ruta(ALTA, operator)
        const raspuns = await cere()
        expect(raspuns.status).toBe(403)
        expect(await raspuns.json()).toMatchObject({ error: { code: 'AI_NEPERMIS' } })
        expect(model).not.toHaveBeenCalled()
        expect(rpc).not.toHaveBeenCalled()
      })

      it(`${nume}, ${cine} la o fermă permisă: trece de gardă`, async () => {
        const { cere, rpc } = ruta(PERMISA, operator)
        const raspuns = await cere()
        // Cheltuielile și investițiile sunt doar ale proprietarului: operatorul e refuzat ca înainte, nu de garda AI.
        if (operator && /cheltuieli|investitii/.test(nume)) {
          expect(await raspuns.json()).not.toMatchObject({ error: { code: 'AI_NEPERMIS' } })
          return
        }
        expect(raspuns.status).not.toBe(403)
        // A ajuns la limită (`check_and_log_ai_usage`, la chat `check_and_increment_ai_usage`).
        expect(rpc.mock.calls.some(([functie]) => String(functie).startsWith('check_and'))).toBe(true)
      })
    }
  }

  it('/propuneri: 404 la o fermă nepermisă, pagina la una permisă', async () => {
    const { default: PropuneriPage } = await import('@/app/(dashboard)/propuneri/page')
    for (const ferma of [ALTA, null]) {
      pagina.ferma = ferma
      await expect(PropuneriPage()).rejects.toThrow('404')
    }
    pagina.ferma = PERMISA
    await expect(PropuneriPage()).resolves.toBeTruthy()
  })
})
