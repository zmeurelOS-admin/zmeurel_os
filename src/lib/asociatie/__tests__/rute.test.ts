/// <reference types="vite/client" />
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Cât e oprită Asociația (promptul 47): fiecare metodă din `/api/association/**` și bifa din Admin răspund 404 fără să
 * atingă baza, iar fiecare `page.tsx` al Asociației cheamă garda. O rută sau o pagină nouă fără gardă pică testul.
 */
const atins = vi.fn(() => {
  throw new Error('baza nu trebuie atinsă')
})
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => atins() }))
vi.mock('@/lib/supabase/admin', () => ({ getSupabaseAdmin: () => atins() }))

const radacina = path.resolve(__dirname, '../../..')
const rute = import.meta.glob<Record<string, unknown>>('/src/app/api/{association,admin/tenant-association}/**/route.ts')
const METODE = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_ASOCIATIE_ACTIVA', ''))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('API-ul Asociației oprit', () => {
  it('are toate cele 15 fișiere de rute', () => {
    expect(Object.keys(rute)).toHaveLength(15)
  })

  it.each(Object.keys(rute))('%s: fiecare metodă răspunde 404', async (fisier) => {
    const modul = await rute[fisier]()
    const metode = METODE.filter((metoda) => typeof modul[metoda] === 'function')
    expect(metode.length).toBeGreaterThan(0)
    for (const metoda of metode) {
      const handler = modul[metoda] as (request: Request, context: unknown) => Promise<Response>
      const raspuns = await handler(new Request('http://localhost/x', { method: metoda }), { params: Promise.resolve({ productId: 'p' }) })
      expect(`${metoda} ${raspuns.status}`).toBe(`${metoda} 404`)
    }
    expect(atins).not.toHaveBeenCalled()
  })

  it('proxy: /api/association răspunde 404 fără sesiune', async () => {
    const { proxy } = await import('@/proxy')
    const { NextRequest } = await import('next/server')
    const raspuns = await proxy(new NextRequest('http://localhost:3000/api/association/settings'))
    expect(raspuns.status).toBe(404)
    expect(atins).not.toHaveBeenCalled()
  })
})

function pagini(dosar: string): string[] {
  if (!existsSync(dosar)) return []
  return readdirSync(dosar, { withFileTypes: true }).flatMap((intrare) => {
    const cale = path.join(dosar, intrare.name)
    if (intrare.isDirectory()) return pagini(cale)
    return intrare.name === 'page.tsx' ? [cale] : []
  })
}

describe('paginile Asociației cheamă garda', () => {
  const dashboard = pagini(path.join(radacina, 'app/(dashboard)/asociatie'))
  const publice = pagini(path.join(radacina, 'app/magazin/asociatie'))

  it('sunt 9 în dashboard și 8 publice', () => {
    expect(dashboard).toHaveLength(9)
    expect(publice).toHaveLength(8)
  })

  it.each(dashboard)('%s cere accesul la asociație', (fisier) => {
    expect(readFileSync(fisier, 'utf8')).toMatch(/await requireAssociationAccess\(/)
  })

  it.each(publice)('%s cere Asociația pornită', (fisier) => {
    expect(readFileSync(fisier, 'utf8')).toMatch(/cereAsociatiaActiva\(\)/)
  })

  it('layout-ul public oprește înainte de citirea catalogului', () => {
    const sursa = readFileSync(path.join(radacina, 'app/magazin/asociatie/layout.tsx'), 'utf8')
    expect(sursa.indexOf('  cereAsociatiaActiva()')).toBeLessThan(sursa.indexOf('loadAssociationCatalogCached(),'))
  })
})
