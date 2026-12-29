// @vitest-environment node
import { NextRequest } from 'next/server'
import { getRedirectUrl, getRewrittenUrl, unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Domeniile după retragerea magazinului (promptul 51, §3), prin `proxy()` întreg: `/` de pe zmeurel.ro, www și
 * comanda arată pagina fără sesiune și fără redirecționare; celelalte adrese vechi merg pe caietulfermei.ro.
 */

const sesiune = vi.fn()

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => {
    sesiune()
    return { auth: { getUser: async () => ({ data: { user: null }, error: null }) } }
  },
}))
vi.mock('@/lib/supabase/admin', () => ({
  getSupabaseAdmin: () => {
    throw new Error('baza nu trebuie atinsă')
  },
}))

import { config, proxy } from '@/proxy'

const PAGINA = ['zmeurel.ro', 'www.zmeurel.ro', 'comanda.zmeurel.ro']
const VECHI_PLATFORMA = ['zmeurel.ro', 'www.zmeurel.ro', 'app.zmeurel.ro']

const cere = (host: string, cale: string) => proxy(new NextRequest(`https://${host}${cale}`, { headers: { host } }))
const rescrisCatre = (raspuns: Awaited<ReturnType<typeof proxy>>) => {
  const url = getRewrittenUrl(raspuns)
  return url ? new URL(url).pathname : null
}

beforeEach(() => vi.stubEnv('SHOP_DOMAIN', ''))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe.each([
  ['pornit', '1'],
  ['oprit', ''],
])('flagul de redirecționare %s', (_nume, flag) => {
  beforeEach(() => vi.stubEnv('REDIRECT_OLD_DOMAIN', flag))

  it.each(PAGINA)('%s: `/` arată pagina, fără redirecționare și fără sesiune', async (host) => {
    const raspuns = await cere(host, '/?utm_source=fb')
    expect(raspuns.status).toBe(200)
    expect(getRedirectUrl(raspuns)).toBeNull()
    expect(rescrisCatre(raspuns)).toBe('/comanda')
    expect(sesiune).not.toHaveBeenCalled()
  })

  it.each(['caietulfermei.ro', 'localhost:3000'])('%s: `/` rămâne prima pagină a platformei', async (host) => {
    const raspuns = await cere(host, '/')
    expect(raspuns.status).toBe(200)
    expect(rescrisCatre(raspuns)).toBeNull()
  })

  it.each(['/a/tok_1234567890abcdef?x=1', '/comanda', '/dashboard'])('comanda.zmeurel.ro %s: nu pleacă nicăieri (fără bucle)', async (cale) => {
    const raspuns = await cere('comanda.zmeurel.ro', cale)
    expect(getRedirectUrl(raspuns)).toBeNull()
    expect(sesiune).not.toHaveBeenCalled()
  })

  it.each(['zmeurel.ro', 'www.zmeurel.ro', 'comanda.zmeurel.ro', 'app.zmeurel.ro'])('%s: ruta de cron nu se redirecționează cu 308', async (host) => {
    const raspuns = await cere(host, '/api/cron/notificari-dimineata')
    expect(raspuns.status).not.toBe(308)
  })
})

describe('adresele vechi ale platformei', () => {
  it.each(VECHI_PLATFORMA)('%s, flag pornit: aceeași cale pe caietulfermei.ro, cu 308', async (host) => {
    vi.stubEnv('REDIRECT_OLD_DOMAIN', '1')
    const raspuns = await cere(host, '/a/tok_1234567890abcdef?x=1')
    expect(raspuns.status).toBe(308)
    expect(getRedirectUrl(raspuns)).toBe('https://caietulfermei.ro/a/tok_1234567890abcdef?x=1')
    expect(sesiune).not.toHaveBeenCalled()
  })

  it('app.zmeurel.ro `/`, flag pornit: platforma, nu pagina', async () => {
    vi.stubEnv('REDIRECT_OLD_DOMAIN', '1')
    const raspuns = await cere('app.zmeurel.ro', '/')
    expect(raspuns.status).toBe(308)
    expect(getRedirectUrl(raspuns)).toBe('https://caietulfermei.ro/')
  })

  it.each(['zmeurel.ro', 'www.zmeurel.ro'])('%s, flag oprit: restul adreselor cer cont, ca pe platformă', async (host) => {
    vi.stubEnv('REDIRECT_OLD_DOMAIN', '')
    const raspuns = await cere(host, '/dashboard')
    expect(new URL(getRedirectUrl(raspuns) ?? '').pathname).toBe('/login')
    expect(sesiune).toHaveBeenCalled()
  })
})

describe('fișierele paginii nu trec prin proxy (deci nu pleacă pe alt domeniu)', () => {
  const trece = (cale: string) => unstable_doesMiddlewareMatch({ config, url: `https://zmeurel.ro${cale}` })

  it.each([
    '/_next/static/chunks/webpack-abc.js',
    '/_next/static/media/fraunces.woff2',
    '/_next/image?url=%2Fshop%2Fshop-ferma.jpg&w=750&q=75',
    '/shop/shop-ferma.jpg',
    '/shop/og-extrasezon.jpg',
    '/shop-icon-192.png',
    '/favicon.ico',
    '/manifest.webmanifest',
    '/sw.js',
    '/sw-retras.js',
    '/push-handlers.js',
  ])('%s', (cale) => {
    expect(trece(cale)).toBe(false)
  })

  it('paginile trec', () => {
    expect(trece('/')).toBe(true)
    expect(trece('/comanda')).toBe(true)
  })
})
